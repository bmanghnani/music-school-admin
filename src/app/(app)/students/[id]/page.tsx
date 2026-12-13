import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { WEEKDAYS, fmtDate, fmtMonth, fmtTime, todayIST } from "@/lib/dates";
import { activeInstruments, activeTeachers } from "@/lib/lookups";
import { feesForMonth, rupees } from "@/lib/fees";
import { setStudentActive } from "@/app/actions";
import { Card, Flash, PageHeader, StatusBadge, btnGhost, one, type SP } from "@/components/ui";
import { StudentForm, type StudentData } from "@/components/student-form";
import { ScheduleForm } from "@/components/schedule-form";
import { SlotActions } from "@/components/slot-actions";

export default async function StudentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const s = await queryOne<StudentData & { id: number; name: string; active: number }>("SELECT * FROM students WHERE id=?", [id]);
  if (!s) notFound();
  const today = todayIST();
  const month = today.slice(0, 7);
  const back = `/students/${id}`;
  const [slots, recent, payments, teachers, instruments, fee] = await Promise.all([
    query<{ id: number; weekday: number; start_time: string; duration_min: number; teacher_id: number; teacher: string; instrument: string }>(
      `SELECT s.id, s.weekday, TIME_FORMAT(s.start_time,'%H:%i') AS start_time, s.duration_min, s.teacher_id, t.name AS teacher, i.name AS instrument
       FROM schedules s JOIN teachers t ON t.id=s.teacher_id JOIN instruments i ON i.id=s.instrument_id
       WHERE s.student_id=? AND (s.end_date IS NULL OR s.end_date >= ?) ORDER BY FIELD(s.weekday,1,2,3,4,5,6,0), s.start_time`,
      [id, today],
    ),
    query<{ id: number; class_date: string; start_time: string; status: string; instrument: string; teacher: string }>(
      `SELECT c.id, c.class_date, TIME_FORMAT(c.start_time,'%H:%i') AS start_time, c.status, i.name AS instrument, COALESCE(a.name, t.name) AS teacher
       FROM classes c JOIN instruments i ON i.id=c.instrument_id JOIN teachers t ON t.id=c.scheduled_teacher_id LEFT JOIN teachers a ON a.id=c.actual_teacher_id
       WHERE c.student_id=? AND c.class_date <= ? ORDER BY c.class_date DESC, c.start_time DESC LIMIT 20`,
      [id, today],
    ),
    query<{ id: number; month: string; amount: number; paid_on: string; mode: string }>(
      "SELECT id, month, amount, paid_on, mode FROM fee_payments WHERE student_id=? ORDER BY paid_on DESC, id DESC LIMIT 24",
      [id],
    ),
    activeTeachers(),
    activeInstruments(),
    feesForMonth(month, id),
  ]);
  const f = fee[0];

  return (
    <div className="space-y-5">
      <PageHeader title={s.name} sub={<>{s.active ? "Active student" : <span className="text-red-600">Inactive</span>}{s.phone && ` · ${s.phone}`}{s.guardian_name && ` · Parent: ${s.guardian_name}`}</>}>
        <Link href="/students" className={btnGhost}>← All students</Link>
        <form action={setStudentActive}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="active" value={s.active ? "0" : "1"} />
          <input type="hidden" name="back" value={back} />
          <button className={btnGhost}>{s.active ? "Mark inactive (left school)" : "Re-activate"}</button>
        </form>
      </PageHeader>
      <Flash msg={one(sp.msg)} err={one(sp.err)} />

      <Card title="Weekly classes and teacher">
        {slots.length === 0 ? (
          <p className="mb-3 text-sm text-amber-700">No weekly class yet. Add one below.</p>
        ) : (
          <div className="mb-4 divide-y divide-slate-100">
            {slots.map((sl) => (
              <div key={sl.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm">
                <div className="w-40 font-medium">{WEEKDAYS[sl.weekday]} {fmtTime(sl.start_time)}</div>
                <div className="flex-1"><span className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs text-indigo-700">{sl.instrument}</span> with {sl.teacher} · {sl.duration_min} min</div>
                <SlotActions id={sl.id} teacherId={sl.teacher_id} teachers={teachers} back={back} />
              </div>
            ))}
          </div>
        )}
        {s.active ? (
          <details open={slots.length === 0} id="add-class">
            <summary className="cursor-pointer text-sm font-medium text-indigo-700">{slots.length === 0 ? "Assign teacher and weekly class" : "+ Add weekly class"}</summary>
            <div className="mt-3"><ScheduleForm back={back} fixedStudent={id} teachers={teachers} instruments={instruments} today={today} /></div>
          </details>
        ) : null}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Recent classes">
          {recent.length === 0 ? <p className="text-sm text-slate-500">No classes yet.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {recent.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span>{fmtDate(c.class_date)} · {fmtTime(c.start_time)} · {c.instrument} · {c.teacher}</span>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Fees">
          {f && (
            <div className="mb-3 rounded-lg bg-slate-50 p-3 text-sm">
              <b>{fmtMonth(month)}:</b> {f.fee_type === "per_class" ? `per class, ${f.basis}, ` : ""}due {rupees(f.due)}, paid {rupees(f.paid)}
              {f.balance > 0 ? <span className="text-red-600"> · {rupees(f.balance)} pending</span> : <span className="text-emerald-700"> · fully paid</span>}
              {" "}<Link href={`/fees?month=${month}&q=${encodeURIComponent(s.name)}`} className="text-indigo-600">Record payment →</Link>
            </div>
          )}
          {payments.length === 0 ? <p className="text-sm text-slate-500">No payments recorded.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {payments.map((p) => (
                <li key={p.id} className="flex justify-between py-1.5">
                  <span>{fmtMonth(p.month)} · paid {fmtDate(p.paid_on)} · {p.mode.toUpperCase()}</span>
                  <span className="flex gap-3"><b>{rupees(p.amount)}</b><Link href={`/receipt/${p.id}`} className="text-indigo-600">Receipt</Link></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <details>
        <summary className="cursor-pointer text-sm font-medium text-indigo-700">Edit student details</summary>
        <Card className="mt-3"><StudentForm s={s} back={back} /></Card>
      </details>
    </div>
  );
}
