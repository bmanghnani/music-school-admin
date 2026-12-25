import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { ensureClasses } from "@/lib/classes";
import { addDays, fmtDate, isDate, todayIST } from "@/lib/dates";
import { markAllPresent, markTeacherAttendance } from "@/app/actions";
import { Empty, Flash, PageHeader, btnGhost, btnSmall, input, one, type SP } from "@/components/ui";

type Row = {
  id: number; name: string; employment: string; classes: number;
  status: string | null; check_in: string | null; check_out: string | null; notes: string | null;
};

const LABEL: Record<string, string> = { present: "Present", half_day: "Half day", absent: "Absent", leave: "Leave" };
const STYLE: Record<string, string> = {
  present: "bg-emerald-100 text-emerald-800", half_day: "bg-sky-100 text-sky-800",
  absent: "bg-red-100 text-red-700", leave: "bg-amber-100 text-amber-800",
};

export default async function AttendancePage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const today = todayIST();
  const date = isDate(one(sp.date)) ? one(sp.date)! : today;
  await ensureClasses(date, date);
  const rows = await query<Row>(
    `SELECT t.id, t.name, t.employment,
            (SELECT COUNT(*) FROM classes c WHERE c.class_date = ? AND c.status <> 'cancelled'
               AND (c.scheduled_teacher_id = t.id OR c.actual_teacher_id = t.id)) AS classes,
            a.status, TIME_FORMAT(a.check_in, '%H:%i') AS check_in, TIME_FORMAT(a.check_out, '%H:%i') AS check_out, a.notes
     FROM teachers t LEFT JOIN teacher_attendance a ON a.teacher_id = t.id AND a.att_date = ?
     WHERE t.active = 1 OR a.id IS NOT NULL
     ORDER BY t.employment = 'part_time', t.name`,
    [date, date],
  );
  const here = `/attendance?date=${date}`;
  const full = rows.filter((r) => r.employment === "full_time");
  const part = rows.filter((r) => r.employment !== "full_time");
  const count = (s: string) => rows.filter((r) => r.status === s).length;

  return (
    <div className="space-y-5">
      <PageHeader title="Teacher attendance" sub={<>{fmtDate(date)}{date === today && " · today"}</>}>
        <Link href={`/attendance?date=${addDays(date, -1)}`} className={btnGhost}>← Prev</Link>
        {date !== today && <Link href="/attendance" className={btnGhost}>Today</Link>}
        <Link href={`/attendance?date=${addDays(date, 1)}`} className={btnGhost}>Next →</Link>
        <form className="flex gap-2"><input type="date" name="date" defaultValue={date} className={input} /><button className={btnGhost}>Go</button></form>
      </PageHeader>
      <Flash msg={one(sp.msg)} err={one(sp.err)} />

      <div className="flex flex-wrap items-center gap-3 text-sm">
        {(["present", "half_day", "leave", "absent"] as const).map((s) => (
          <span key={s} className={`rounded-full px-3 py-1 ${STYLE[s]}`}>{LABEL[s]}: <b>{count(s)}</b></span>
        ))}
        <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">Not marked: <b>{rows.filter((r) => !r.status).length}</b></span>
        {full.some((r) => !r.status) && (
          <form action={markAllPresent} className="ml-auto">
            <input type="hidden" name="date" value={date} />
            <input type="hidden" name="back" value={here} />
            <button className={btnGhost}>Mark all unmarked full-time present</button>
          </form>
        )}
      </div>

      {rows.length === 0 ? <Empty>No teachers yet.</Empty> : (
        <>
          <Section title="Full-time teachers" rows={full} date={date} back={here} />
          <Section title="Part-time teachers" rows={part} date={date} back={here} />
        </>
      )}
      <p className="text-xs text-slate-500">Set each teacher as full time or part time on their page under Teachers. Monthly totals are in the Monthly report.</p>
    </div>
  );
}

function Section({ title, rows, date, back }: { title: string; rows: Row[]; date: string; back: string }) {
  if (rows.length === 0) return null;
  return (
    <div>
      <h2 className="mb-2 font-semibold text-slate-700">{title} <span className="text-sm font-normal text-slate-400">· {rows.length}</span></h2>
      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {rows.map((r) => (
          <form key={r.id} action={markTeacherAttendance} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
            <input type="hidden" name="teacher_id" value={r.id} />
            <input type="hidden" name="date" value={date} />
            <input type="hidden" name="back" value={back} />
            <div className="min-w-[180px] flex-1">
              <div className="flex items-center gap-2">
                <Link href={`/teachers/${r.id}`} className="font-medium hover:text-indigo-700">{r.name}</Link>
                {r.status && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STYLE[r.status]}`}>{LABEL[r.status]}</span>}
              </div>
              <div className="text-xs text-slate-500">
                {Number(r.classes)} class{Number(r.classes) === 1 ? "" : "es"} today
                {r.check_in && ` · in ${r.check_in}`}{r.check_out && ` · out ${r.check_out}`}{r.notes && ` · ${r.notes}`}
              </div>
            </div>
            <label className="flex items-center gap-1 text-xs text-slate-500">In <input type="time" name="check_in" defaultValue={r.check_in ?? ""} className="rounded-md border border-slate-300 px-1 py-1 text-xs" /></label>
            <label className="flex items-center gap-1 text-xs text-slate-500">Out <input type="time" name="check_out" defaultValue={r.check_out ?? ""} className="rounded-md border border-slate-300 px-1 py-1 text-xs" /></label>
            <input name="notes" defaultValue={r.notes ?? ""} placeholder="Note" className="w-28 rounded-md border border-slate-300 px-2 py-1 text-xs" />
            <div className="flex gap-1">
              <button name="status" value="present" className={`${btnSmall} bg-emerald-600 text-white hover:bg-emerald-700`}>Present</button>
              <button name="status" value="half_day" className={`${btnSmall} bg-sky-100 text-sky-800 hover:bg-sky-200`}>Half day</button>
              <button name="status" value="leave" className={`${btnSmall} bg-amber-100 text-amber-800 hover:bg-amber-200`}>Leave</button>
              <button name="status" value="absent" className={`${btnSmall} bg-red-50 text-red-700 hover:bg-red-100`}>Absent</button>
              {r.status && <button name="status" value="clear" className={`${btnSmall} text-slate-400 hover:text-slate-700`}>Clear</button>}
            </div>
          </form>
        ))}
      </div>
    </div>
  );
}
