"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { execute, queryOne } from "@/lib/db";
import { endSession, requireAdmin, requireUser, startSession } from "@/lib/auth";
import { addDays, isDate, todayIST } from "@/lib/dates";
import { DEMO_INTEREST_LABEL, DEMO_LEVEL_LABEL, LEAD_SOURCES, LEAD_STATUSES, LEAD_STATUS_LABEL } from "@/lib/leads";

function str(fd: FormData, k: string): string {
  const v = fd.get(k);
  return typeof v === "string" ? v.trim() : "";
}
function opt(fd: FormData, k: string): string | null {
  const v = str(fd, k);
  return v === "" ? null : v;
}
function int(fd: FormData, k: string): number {
  const n = Number(str(fd, k));
  return Number.isInteger(n) ? n : NaN;
}
/** Only allow redirects back to our own pages. */
function back(fd: FormData, fallback: string): string {
  const r = str(fd, "back");
  return r.startsWith("/") && !r.startsWith("//") ? r : fallback;
}
function withMsg(fullPath: string, key: "msg" | "err", text: string) {
  const [path, hash] = fullPath.split("#");
  const [p, q] = path.split("?");
  const sp = new URLSearchParams(q);
  sp.delete("msg");
  sp.delete("err");
  sp.set(key, text);
  return `${p}?${sp.toString()}${hash ? `#${hash}` : ""}`;
}
function fail(path: string, text: string): never {
  redirect(withMsg(path, "err", text));
}
function ok(path: string, text: string): never {
  revalidatePath("/", "layout");
  redirect(withMsg(path, "msg", text));
}
/** Rupee amount as a whole number, or null when blank. */
function money(fd: FormData, k: string): number | null {
  const v = str(fd, k).replace(/[,₹\s]/g, "");
  if (v === "") return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
function validTime(t: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

/* ---------- Auth ---------- */

export async function login(fd: FormData) {
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const u = await queryOne<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE email = ? AND active = 1",
    [email],
  );
  if (!u || !(await bcrypt.compare(password, u.password_hash))) redirect("/login?err=1");
  await startSession(u.id);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

/* ---------- Students ---------- */

export async function saveStudent(fd: FormData) {
  await requireUser();
  const id = int(fd, "id");
  const name = str(fd, "name");
  const path = back(fd, "/students");
  if (!name) fail(path, "Name is required");
  const joined = opt(fd, "joined_on");
  const feeType = str(fd, "fee_type") === "per_class" ? "per_class" : "monthly";
  const vals = [
    name, opt(fd, "phone"), opt(fd, "guardian_name"), opt(fd, "email"), joined && isDate(joined) ? joined : null,
    feeType, money(fd, "monthly_fee"), money(fd, "class_fee"), opt(fd, "notes"),
  ];
  if (id > 0) {
    await execute("UPDATE students SET name=?, phone=?, guardian_name=?, email=?, joined_on=?, fee_type=?, monthly_fee=?, class_fee=?, notes=? WHERE id=?", [...vals, id]);
    ok(path, "Student saved");
  }
  const r = await execute("INSERT INTO students (name, phone, guardian_name, email, joined_on, fee_type, monthly_fee, class_fee, notes) VALUES (?,?,?,?,?,?,?,?,?)", vals);
  const studentPath = `/students/${r.insertId}`;
  if (int(fd, "teacher_id") > 0) {
    const n = await createSlots(fd, r.insertId, studentPath);
    ok(studentPath, `Student added with ${n} weekly class${n > 1 ? "es" : ""}`);
  }
  ok(studentPath, "Student added. Now add their weekly class below.");
}

export async function setStudentActive(fd: FormData) {
  await requireUser();
  const id = int(fd, "id");
  const active = str(fd, "active") === "1";
  await execute("UPDATE students SET active=? WHERE id=?", [active ? 1 : 0, id]);
  if (!active) {
    // Stop their weekly slots from today and clear future unmarked classes.
    const today = todayIST();
    await execute("UPDATE schedules SET end_date=? WHERE student_id=? AND (end_date IS NULL OR end_date > ?)", [addDays(today, -1), id, today]);
    await execute("DELETE FROM classes WHERE student_id=? AND class_date >= ? AND status='scheduled'", [id, today]);
  }
  ok(back(fd, `/students/${id}`), active ? "Student re-activated" : "Student marked inactive and future classes removed");
}

/* ---------- Teachers ---------- */

export async function saveTeacher(fd: FormData) {
  await requireUser();
  const id = int(fd, "id");
  const name = str(fd, "name");
  const path = back(fd, "/teachers");
  if (!name) fail(path, "Name is required");
  const employment = str(fd, "employment") === "full_time" ? "full_time" : "part_time";
  const vals = [name, opt(fd, "phone"), opt(fd, "email"), opt(fd, "instruments"), employment, opt(fd, "notes")];
  if (id > 0) {
    await execute("UPDATE teachers SET name=?, phone=?, email=?, instruments=?, employment=?, notes=? WHERE id=?", [...vals, id]);
    ok(path, "Teacher saved");
  }
  await execute("INSERT INTO teachers (name, phone, email, instruments, employment, notes) VALUES (?,?,?,?,?,?)", vals);
  ok(path, "Teacher added");
}

export async function setTeacherActive(fd: FormData) {
  await requireUser();
  const id = int(fd, "id");
  const active = str(fd, "active") === "1";
  if (!active) {
    const s = await queryOne<{ n: number }>(
      "SELECT COUNT(*) AS n FROM schedules WHERE teacher_id=? AND (end_date IS NULL OR end_date >= ?)",
      [id, todayIST()],
    );
    if (s && Number(s.n) > 0) fail(back(fd, `/teachers/${id}`), `This teacher still has ${s.n} weekly slot(s). Move them to another teacher first.`);
  }
  await execute("UPDATE teachers SET active=? WHERE id=?", [active ? 1 : 0, id]);
  ok(back(fd, `/teachers/${id}`), active ? "Teacher re-activated" : "Teacher marked inactive");
}

/* ---------- Instruments ---------- */

export async function addInstrument(fd: FormData) {
  await requireUser();
  const name = str(fd, "name");
  if (!name) fail("/settings", "Name is required");
  const ex = await queryOne("SELECT id FROM instruments WHERE name=?", [name]);
  if (ex) fail("/settings", "That instrument already exists");
  await execute("INSERT INTO instruments (name, default_fee, class_fee) VALUES (?, ?, ?)", [name, money(fd, "default_fee"), money(fd, "class_fee")]);
  ok("/settings", "Instrument added");
}

export async function setInstrumentFee(fd: FormData) {
  await requireUser();
  await execute("UPDATE instruments SET default_fee=?, class_fee=? WHERE id=?", [money(fd, "default_fee"), money(fd, "class_fee"), int(fd, "id")]);
  ok("/settings", "Fee updated");
}

export async function setInstrumentActive(fd: FormData) {
  await requireUser();
  await execute("UPDATE instruments SET active=? WHERE id=?", [str(fd, "active") === "1" ? 1 : 0, int(fd, "id")]);
  ok("/settings", "Saved");
}

/* ---------- Weekly schedule ---------- */

export async function addSchedule(fd: FormData) {
  await requireUser();
  const path = back(fd, "/schedule");
  const n = await createSlots(fd, int(fd, "student_id"), path);
  ok(path, n > 1 ? `${n} weekly slots added` : "Weekly slot added");
}

/** Creates weekly slots from the class fields of a form. Redirects with an error if they're invalid. */
async function createSlots(fd: FormData, student: number, path: string): Promise<number> {
  const teacher = int(fd, "teacher_id");
  const instrument = int(fd, "instrument_id");
  const time = str(fd, "start_time").slice(0, 5);
  const duration = int(fd, "duration_min") || 60;
  const startDate = str(fd, "start_date") || todayIST();
  const days = fd.getAll("weekday").map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  if (!(student > 0 && teacher > 0 && instrument > 0)) fail(path, "Choose a student, teacher and instrument");
  if (!validTime(time)) fail(path, "Enter a valid start time");
  if (!days.length) fail(path, "Pick at least one day of the week");
  if (!isDate(startDate)) fail(path, "Enter a valid start date");
  if (duration < 15 || duration > 240) fail(path, "Duration should be between 15 and 240 minutes");

  if (str(fd, "allow_overlap") !== "1") {
    for (const d of days) {
      const clash = await queryOne<{ name: string; t: string }>(
        `SELECT st.name, TIME_FORMAT(s.start_time, '%H:%i') AS t FROM schedules s JOIN students st ON st.id = s.student_id
         WHERE s.teacher_id = ? AND s.weekday = ? AND (s.end_date IS NULL OR s.end_date >= ?) AND st.active = 1
           AND s.start_time < ADDTIME(CAST(? AS TIME), SEC_TO_TIME(? * 60))
           AND ADDTIME(s.start_time, SEC_TO_TIME(s.duration_min * 60)) > CAST(? AS TIME)
         LIMIT 1`,
        [teacher, d, startDate, time, duration, time],
      );
      if (clash) {
        fail(path, `This teacher already has ${clash.name} at ${clash.t} on that day. Pick another teacher or time, or tick "allow overlap" for a group class.`);
      }
    }
  }
  for (const d of days) {
    await execute(
      "INSERT INTO schedules (student_id, teacher_id, instrument_id, weekday, start_time, duration_min, start_date) VALUES (?,?,?,?,?,?,?)",
      [student, teacher, instrument, d, time, duration, startDate],
    );
  }
  return days.length;
}

export async function endSchedule(fd: FormData) {
  await requireUser();
  const id = int(fd, "id");
  const path = back(fd, "/schedule");
  const lastDate = str(fd, "end_date") || addDays(todayIST(), -1);
  if (!isDate(lastDate)) fail(path, "Enter a valid date");
  await execute("UPDATE schedules SET end_date=? WHERE id=?", [lastDate, id]);
  await execute("DELETE FROM classes WHERE schedule_id=? AND class_date > ? AND status='scheduled'", [id, lastDate]);
  ok(path, "Weekly slot stopped");
}

export async function changeScheduleTeacher(fd: FormData) {
  await requireUser();
  const id = int(fd, "id");
  const teacher = int(fd, "teacher_id");
  const path = back(fd, "/schedule");
  if (!(teacher > 0)) fail(path, "Choose a teacher");
  await execute("UPDATE schedules SET teacher_id=? WHERE id=?", [teacher, id]);
  await execute(
    "UPDATE classes SET scheduled_teacher_id=? WHERE schedule_id=? AND class_date >= ? AND status='scheduled'",
    [teacher, id, todayIST()],
  );
  ok(path, "Teacher changed for upcoming classes");
}

/* ---------- Classes & attendance ---------- */

const STATUSES = ["scheduled", "taken", "student_absent", "cancelled"] as const;

export async function markClass(fd: FormData) {
  const user = await requireUser();
  const id = int(fd, "id");
  const status = str(fd, "status") as (typeof STATUSES)[number];
  const path = back(fd, "/");
  if (!STATUSES.includes(status)) fail(path, "Unknown status");
  const cls = await queryOne<{ scheduled_teacher_id: number }>("SELECT scheduled_teacher_id FROM classes WHERE id=?", [id]);
  if (!cls) fail(path, "Class not found");
  let actual: number | null = int(fd, "actual_teacher_id");
  if (!(actual > 0)) actual = cls.scheduled_teacher_id;
  if (status === "scheduled") {
    await execute("UPDATE classes SET status='scheduled', actual_teacher_id=NULL, marked_by=NULL, marked_at=NULL, notes=? WHERE id=?", [opt(fd, "notes"), id]);
  } else {
    await execute(
      "UPDATE classes SET status=?, actual_teacher_id=?, notes=?, marked_by=?, marked_at=NOW() WHERE id=?",
      [status, status === "taken" ? actual : null, opt(fd, "notes"), user.id, id],
    );
  }
  revalidatePath("/", "layout");
  redirect(path);
}

export async function addOneOffClass(fd: FormData) {
  await requireUser();
  const path = back(fd, "/");
  const student = int(fd, "student_id");
  const teacher = int(fd, "teacher_id");
  const instrument = int(fd, "instrument_id");
  const date = str(fd, "class_date");
  const time = str(fd, "start_time").slice(0, 5);
  const duration = int(fd, "duration_min") || 60;
  if (!(student > 0 && teacher > 0 && instrument > 0)) fail(path, "Choose a student, teacher and instrument");
  if (!isDate(date)) fail(path, "Enter a valid date");
  if (!validTime(time)) fail(path, "Enter a valid start time");
  await execute(
    "INSERT INTO classes (student_id, instrument_id, scheduled_teacher_id, class_date, start_time, duration_min, notes) VALUES (?,?,?,?,?,?,?)",
    [student, instrument, teacher, date, time, duration, opt(fd, "notes")],
  );
  ok(path, `Extra class added for ${date}`);
}

export async function deleteClass(fd: FormData) {
  await requireUser();
  const id = int(fd, "id");
  const path = back(fd, "/");
  const c = await queryOne<{ schedule_id: number | null; status: string }>("SELECT schedule_id, status FROM classes WHERE id=?", [id]);
  if (!c) fail(path, "Class not found");
  if (c.schedule_id) fail(path, "Weekly classes can't be deleted. Mark them Cancelled instead.");
  await execute("DELETE FROM classes WHERE id=?", [id]);
  ok(path, "Extra class removed");
}

/* ---------- Staff accounts ---------- */

export async function addStaff(fd: FormData) {
  await requireAdmin();
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const role = str(fd, "role") === "admin" ? "admin" : "staff";
  if (!name || !email) fail("/staff", "Name and email are required");
  if (password.length < 8) fail("/staff", "Password must be at least 8 characters");
  if (await queryOne("SELECT id FROM users WHERE email=?", [email])) fail("/staff", "A login with that email already exists");
  await execute("INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)", [name, email, await bcrypt.hash(password, 10), role]);
  ok("/staff", `Login created for ${name}`);
}

export async function setStaffActive(fd: FormData) {
  const me = await requireAdmin();
  const id = int(fd, "id");
  if (id === me.id) fail("/staff", "You can't disable your own login");
  await execute("UPDATE users SET active=? WHERE id=?", [str(fd, "active") === "1" ? 1 : 0, id]);
  ok("/staff", "Saved");
}

export async function setStaffRole(fd: FormData) {
  const me = await requireAdmin();
  const id = int(fd, "id");
  if (id === me.id) fail("/staff", "You can't change your own role");
  await execute("UPDATE users SET role=? WHERE id=?", [str(fd, "role") === "admin" ? "admin" : "staff", id]);
  ok("/staff", "Role updated");
}

export async function resetStaffPassword(fd: FormData) {
  await requireAdmin();
  const password = str(fd, "password");
  if (password.length < 8) fail("/staff", "Password must be at least 8 characters");
  await execute("UPDATE users SET password_hash=? WHERE id=?", [await bcrypt.hash(password, 10), int(fd, "id")]);
  ok("/staff", "Password reset");
}

export async function changeMyPassword(fd: FormData) {
  const me = await requireUser();
  const current = str(fd, "current");
  const next = str(fd, "password");
  const row = await queryOne<{ password_hash: string }>("SELECT password_hash FROM users WHERE id=?", [me.id]);
  if (!row || !(await bcrypt.compare(current, row.password_hash))) fail("/account", "Current password is wrong");
  if (next.length < 8) fail("/account", "New password must be at least 8 characters");
  await execute("UPDATE users SET password_hash=? WHERE id=?", [await bcrypt.hash(next, 10), me.id]);
  ok("/account", "Password changed");
}


/* ---------- Fees ---------- */

const MODES = ["cash", "upi", "card", "bank", "other"];

export async function recordPayment(fd: FormData) {
  const me = await requireUser();
  const path = back(fd, "/fees");
  const student = int(fd, "student_id");
  const month = str(fd, "month");
  const amount = money(fd, "amount");
  const paidOn = str(fd, "paid_on") || todayIST();
  const mode = MODES.includes(str(fd, "mode")) ? str(fd, "mode") : "cash";
  if (!(student > 0)) fail(path, "Choose a student");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail(path, "Choose a valid month");
  if (!amount) fail(path, "Enter the amount received");
  if (!isDate(paidOn)) fail(path, "Enter a valid payment date");
  const r = await execute(
    "INSERT INTO fee_payments (student_id, month, amount, paid_on, mode, reference, notes, recorded_by) VALUES (?,?,?,?,?,?,?,?)",
    [student, month, amount, paidOn, mode, opt(fd, "reference"), opt(fd, "notes"), me.id],
  );
  ok(path, `Payment of ₹${amount.toLocaleString("en-IN")} recorded (receipt #${r.insertId})`);
}

export async function deletePayment(fd: FormData) {
  await requireAdmin();
  await execute("DELETE FROM fee_payments WHERE id=?", [int(fd, "id")]);
  ok(back(fd, "/fees"), "Payment deleted");
}

/* ---------- Teacher attendance ---------- */

const ATT = ["present", "half_day", "absent", "leave"];

export async function markTeacherAttendance(fd: FormData) {
  const me = await requireUser();
  const path = back(fd, "/attendance");
  const teacher = int(fd, "teacher_id");
  const date = str(fd, "date");
  const status = str(fd, "status");
  if (!(teacher > 0) || !isDate(date)) fail(path, "Invalid teacher or date");
  if (status === "clear") {
    await execute("DELETE FROM teacher_attendance WHERE teacher_id=? AND att_date=?", [teacher, date]);
  } else {
    if (!ATT.includes(status)) fail(path, "Unknown status");
    const tin = str(fd, "check_in").slice(0, 5);
    const tout = str(fd, "check_out").slice(0, 5);
    const working = status === "present" || status === "half_day";
    await execute(
      `INSERT INTO teacher_attendance (teacher_id, att_date, status, check_in, check_out, notes, marked_by) VALUES (?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE status=VALUES(status), check_in=VALUES(check_in), check_out=VALUES(check_out), notes=VALUES(notes), marked_by=VALUES(marked_by)`,
      [teacher, date, status, working && validTime(tin) ? tin : null, working && validTime(tout) ? tout : null, opt(fd, "notes"), me.id],
    );
  }
  revalidatePath("/", "layout");
  redirect(path);
}

export async function markAllPresent(fd: FormData) {
  const me = await requireUser();
  const path = back(fd, "/attendance");
  const date = str(fd, "date");
  if (!isDate(date)) fail(path, "Invalid date");
  const r = await execute(
    `INSERT IGNORE INTO teacher_attendance (teacher_id, att_date, status, marked_by)
     SELECT id, ?, 'present', ? FROM teachers WHERE active=1 AND employment='full_time'`,
    [date, me.id],
  );
  ok(path, `${r.affectedRows} full-time teacher(s) marked present`);
}

/* ---------- Enquiries (leads) ---------- */

async function leadFields(fd: FormData) {
  const instruments = fd.getAll("instruments").map(String).map((s) => s.trim()).filter(Boolean).join(", ");
  const source = LEAD_SOURCES.includes(str(fd, "source") as never) ? str(fd, "source") : "other";
  const follow = str(fd, "follow_up_on");
  const owner = int(fd, "owner_id");
  return {
    name: str(fd, "name"),
    phone: opt(fd, "phone"),
    email: opt(fd, "email"),
    guardian_name: opt(fd, "guardian_name"),
    age: opt(fd, "age"),
    instruments: instruments || null,
    source,
    preferred_time: opt(fd, "preferred_time"),
    follow_up_on: isDate(follow) ? follow : null,
    owner_id: owner > 0 ? owner : null,
  };
}

async function leadNote(leadId: number, userId: number | null, body: string, system = false) {
  await execute("INSERT INTO lead_notes (lead_id, user_id, body, is_system) VALUES (?,?,?,?)", [leadId, userId, body, system ? 1 : 0]);
}

export async function createLead(fd: FormData) {
  const me = await requireUser();
  const path = back(fd, "/enquiries");
  const f = await leadFields(fd);
  if (!f.name) fail(path, "Name is required");
  if (!f.phone && !f.email) fail(path, "Add a phone number or email so you can follow up");
  if (f.phone && str(fd, "allow_duplicate") !== "1") {
    const digits = f.phone.replace(/\D/g, "").slice(-10);
    if (digits.length >= 6) {
      const dupLead = await queryOne<{ id: number; name: string }>(
        "SELECT id, name FROM leads WHERE RIGHT(REGEXP_REPLACE(phone, '[^0-9]', ''), 10) = ? LIMIT 1", [digits]);
      const dupStudent = await queryOne<{ id: number; name: string }>(
        "SELECT id, name FROM students WHERE RIGHT(REGEXP_REPLACE(phone, '[^0-9]', ''), 10) = ? LIMIT 1", [digits]);
      if (dupLead || dupStudent) {
        const what = dupLead ? `an enquiry for ${dupLead.name} (#${dupLead.id})` : `student ${dupStudent!.name}`;
        fail(path, `This phone number already belongs to ${what}. Tick "save anyway" to add it as a separate enquiry.`);
      }
    }
  }
  const r = await execute(
    `INSERT INTO leads (name, phone, email, guardian_name, age, instruments, source, preferred_time, follow_up_on, owner_id, created_by)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [f.name, f.phone, f.email, f.guardian_name, f.age, f.instruments, f.source, f.preferred_time, f.follow_up_on, f.owner_id ?? me.id, me.id],
  );
  const comment = str(fd, "comment");
  if (comment) await leadNote(r.insertId, me.id, comment);
  ok(`/enquiries/${r.insertId}`, "Enquiry added");
}

export async function updateLead(fd: FormData) {
  await requireUser();
  const id = int(fd, "id");
  const path = `/enquiries/${id}`;
  const f = await leadFields(fd);
  if (!f.name) fail(path, "Name is required");
  await execute(
    `UPDATE leads SET name=?, phone=?, email=?, guardian_name=?, age=?, instruments=?, source=?, preferred_time=?, owner_id=? WHERE id=?`,
    [f.name, f.phone, f.email, f.guardian_name, f.age, f.instruments, f.source, f.preferred_time, f.owner_id, id],
  );
  ok(path, "Enquiry saved");
}

export async function updateLeadProgress(fd: FormData) {
  const me = await requireUser();
  const id = int(fd, "id");
  const path = back(fd, `/enquiries/${id}`);
  const lead = await queryOne<{ status: string; follow_up_on: string | null }>("SELECT status, follow_up_on FROM leads WHERE id=?", [id]);
  if (!lead) fail(path, "Enquiry not found");
  const status = LEAD_STATUSES.includes(str(fd, "status") as never) ? str(fd, "status") : lead.status;
  const follow = str(fd, "follow_up_on");
  const followUp = isDate(follow) ? follow : null;
  const demoDate = str(fd, "demo_date");
  const demoTime = str(fd, "demo_time").slice(0, 5);
  const demoAt = isDate(demoDate) ? `${demoDate} ${validTime(demoTime) ? demoTime : "00:00"}:00` : null;
  const lostReason = status === "lost" ? opt(fd, "lost_reason") : null;
  if (status === "lost" && !lostReason) fail(path, "Add a reason when marking an enquiry as lost");
  const demoTeacher = int(fd, "demo_teacher_id");
  const prevTeacher = await queryOne<{ demo_teacher_id: number | null }>("SELECT demo_teacher_id FROM leads WHERE id=?", [id]);
  await execute("UPDATE leads SET status=?, follow_up_on=?, demo_at=COALESCE(?, demo_at), demo_teacher_id=?, lost_reason=? WHERE id=?", [
    status, status === "enrolled" || status === "lost" ? null : followUp, demoAt, demoTeacher > 0 ? demoTeacher : null, lostReason, id,
  ]);
  const changes: string[] = [];
  if (status !== lead.status) changes.push(`Status: ${LEAD_STATUS_LABEL[lead.status]} → ${LEAD_STATUS_LABEL[status]}${lostReason ? ` (${lostReason})` : ""}`);
  const teacherName = demoTeacher > 0 ? (await queryOne<{ name: string }>("SELECT name FROM teachers WHERE id=?", [demoTeacher]))?.name : null;
  if (demoAt) changes.push(`Demo on ${demoDate}${validTime(demoTime) ? ` at ${demoTime}` : ""}${teacherName ? ` with ${teacherName}` : ""}`);
  else if (teacherName && prevTeacher?.demo_teacher_id !== demoTeacher) changes.push(`Demo teacher: ${teacherName}`);
  if ((followUp ?? null) !== (lead.follow_up_on ?? null) && status !== "enrolled" && status !== "lost") changes.push(followUp ? `Follow-up set for ${followUp}` : "Follow-up cleared");
  if (changes.length) await leadNote(id, me.id, changes.join(" · "), true);
  const comment = str(fd, "comment");
  if (comment) await leadNote(id, me.id, comment);
  ok(path, "Updated");
}

export async function addLeadComment(fd: FormData) {
  const me = await requireUser();
  const id = int(fd, "id");
  const body = str(fd, "comment");
  if (!body) fail(`/enquiries/${id}`, "Write a comment first");
  await leadNote(id, me.id, body);
  ok(`/enquiries/${id}#comments`, "Comment added");
}

export async function convertLead(fd: FormData) {
  const me = await requireUser();
  const id = int(fd, "id");
  const lead = await queryOne<{ name: string; phone: string | null; email: string | null; guardian_name: string | null; student_id: number | null; status: string }>(
    "SELECT name, phone, email, guardian_name, student_id, status FROM leads WHERE id=?", [id]);
  if (!lead) fail("/enquiries", "Enquiry not found");
  if (lead.student_id) redirect(`/students/${lead.student_id}`);
  const r = await execute("INSERT INTO students (name, phone, guardian_name, email, joined_on, notes) VALUES (?,?,?,?,?,?)", [
    lead.name, lead.phone, lead.guardian_name, lead.email, todayIST(), `From enquiry #${id}`,
  ]);
  await execute("UPDATE leads SET status='enrolled', student_id=?, follow_up_on=NULL WHERE id=?", [r.insertId, id]);
  await leadNote(id, me.id, `Status: ${LEAD_STATUS_LABEL[lead.status]} → Enrolled · converted to student`, true);
  ok(`/students/${r.insertId}`, "Student created from the enquiry. Assign their teacher and weekly class below.");
}

export async function saveDemoFeedback(fd: FormData) {
  const me = await requireUser();
  const id = int(fd, "id");
  const path = `/enquiries/${id}`;
  const lead = await queryOne<{ status: string }>("SELECT status FROM leads WHERE id=?", [id]);
  if (!lead) fail("/enquiries", "Enquiry not found");
  const outcome = ["attended", "no_show"].includes(str(fd, "demo_outcome")) ? str(fd, "demo_outcome") : null;
  if (!outcome) fail(path, "Choose whether they attended the demo");
  const level = ["beginner", "intermediate", "advanced"].includes(str(fd, "demo_level")) ? str(fd, "demo_level") : null;
  const interest = ["hot", "warm", "cold"].includes(str(fd, "demo_interest")) ? str(fd, "demo_interest") : null;
  const teacher = int(fd, "demo_teacher_id");
  const feedback = opt(fd, "demo_feedback");
  // Attending moves the enquiry to "Demo done"; a no-show goes back to "Contacted" so it gets rescheduled.
  const newStatus = lead.status === "enrolled" || lead.status === "lost" ? lead.status : outcome === "attended" ? "demo_done" : "contacted";
  await execute(
    `UPDATE leads SET demo_outcome=?, demo_level=?, demo_interest=?, demo_feedback=?, demo_teacher_id=COALESCE(?, demo_teacher_id), status=? WHERE id=?`,
    [outcome, outcome === "attended" ? level : null, outcome === "attended" ? interest : null, feedback, teacher > 0 ? teacher : null, newStatus, id],
  );
  const parts = [outcome === "attended" ? "Demo attended" : "Didn't come for the demo"];
  if (outcome === "attended" && level) parts.push(`level: ${DEMO_LEVEL_LABEL[level]}`);
  if (outcome === "attended" && interest) parts.push(`interest: ${DEMO_INTEREST_LABEL[interest]}`);
  if (newStatus !== lead.status) parts.push(`Status: ${LEAD_STATUS_LABEL[lead.status]} → ${LEAD_STATUS_LABEL[newStatus]}`);
  await leadNote(id, me.id, parts.join(" · ") + (feedback ? `\nFeedback: ${feedback}` : ""), true);
  ok(path, "Demo feedback saved");
}
