import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { WEEKDAYS, WEEKDAYS_SHORT, fmtTime, todayIST, weekdayOf } from "@/lib/dates";
import { activeInstruments, activeStudents, activeTeachers } from "@/lib/lookups";
import { Card, Empty, Field, Flash, PageHeader, btnGhost, input, one, type SP } from "@/components/ui";
import { ScheduleForm } from "@/components/schedule-form";
import { SlotActions } from "@/components/slot-actions";

type Slot = { id: number; weekday: number; start_time: string; duration_min: number; student_id: number; student: string; teacher_id: number; teacher: string; instrument: string; start_date: string };

export default async function SchedulePage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const today = todayIST();
  const dayParam = one(sp.day);
  const day = dayParam === "all" ? -1 : dayParam !== undefined && /^[0-6]$/.test(dayParam) ? Number(dayParam) : weekdayOf(today);
  const teacherF = Number(one(sp.teacher)) || 0;

  const where = ["(s.end_date IS NULL OR s.end_date >= ?)", "st.active = 1"];
  const params: (string | number)[] = [today];
  if (day >= 0) { where.push("s.weekday = ?"); params.push(day); }
  if (teacherF) { where.push("s.teacher_id = ?"); params.push(teacherF); }

  const [slots, students, teachers, instruments, perDay] = await Promise.all([
    query<Slot>(
      `SELECT s.id, s.weekday, TIME_FORMAT(s.start_time, '%H:%i') AS start_time, s.duration_min, s.student_id, st.name AS student,
              s.teacher_id, t.name AS teacher, i.name AS instrument, s.start_date
       FROM schedules s JOIN students st ON st.id = s.student_id JOIN teachers t ON t.id = s.teacher_id JOIN instruments i ON i.id = s.instrument_id
       WHERE ${where.join(" AND ")}
       ORDER BY FIELD(s.weekday,1,2,3,4,5,6,0), s.start_time, t.name, st.name`,
      params,
    ),
    activeStudents(),
    activeTeachers(),
    activeInstruments(),
    query<{ weekday: number; n: number }>(
      `SELECT s.weekday, COUNT(*) AS n FROM schedules s JOIN students st ON st.id = s.student_id
       WHERE (s.end_date IS NULL OR s.end_date >= ?) AND st.active = 1 ${teacherF ? "AND s.teacher_id = ?" : ""} GROUP BY s.weekday`,
      teacherF ? [today, teacherF] : [today],
    ),
  ]);
  const count = new Map(perDay.map((r) => [Number(r.weekday), Number(r.n)]));
  const total = [...count.values()].reduce((a, b) => a + b, 0);
  const tq = teacherF ? `&teacher=${teacherF}` : "";
  const here = `/schedule?day=${day >= 0 ? day : "all"}${tq}`;

  const byDay = new Map<number, Slot[]>();
  for (const s of slots) byDay.set(s.weekday, [...(byDay.get(s.weekday) ?? []), s]);

  return (
    <div>
      <PageHeader title="Weekly schedule" sub="Recurring weekly slots. Classes are created from these automatically for each date." />
      <Flash msg={one(sp.msg)} err={one(sp.err)} />

      <details className="mb-6" open={total === 0}>
        <summary className="cursor-pointer text-sm font-medium text-indigo-700">+ Add a weekly slot</summary>
        <Card className="mt-3">
          {students.length === 0 || teachers.length === 0 ? (
            <p className="text-sm text-slate-500">
              Add at least one <Link href="/students" className="text-indigo-600">student</Link> and one <Link href="/teachers" className="text-indigo-600">teacher</Link> first.
            </p>
          ) : (
            <ScheduleForm back={here} students={students} teachers={teachers} instruments={instruments} today={today} />
          )}
        </Card>
      </details>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-1">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <Link key={d} href={`/schedule?day=${d}${tq}`} className={`rounded-lg px-3 py-1.5 text-sm ${d === day ? "bg-indigo-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
              {WEEKDAYS_SHORT[d]} <span className="opacity-70">{count.get(d) ?? 0}</span>
            </Link>
          ))}
          <Link href={`/schedule?day=all${tq}`} className={`rounded-lg px-3 py-1.5 text-sm ${day === -1 ? "bg-indigo-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
            All <span className="opacity-70">{total}</span>
          </Link>
        </div>
        <form className="ml-auto flex items-end gap-2">
          <input type="hidden" name="day" value={day >= 0 ? day : "all"} />
          <Field label="Teacher">
            <select name="teacher" defaultValue={teacherF || ""} className={input}>
              <option value="">All teachers</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <button className={btnGhost}>Filter</button>
        </form>
      </div>

      {slots.length === 0 ? (
        <Empty>No weekly slots here yet.</Empty>
      ) : (
        <div className="space-y-5">
          {[...byDay.entries()].map(([d, list]) => (
            <div key={d}>
              <h2 className="mb-2 font-semibold text-slate-700">{WEEKDAYS[d]} <span className="text-sm font-normal text-slate-400">· {list.length} slots</span></h2>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {list.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
                    <div className="w-20 text-sm font-semibold text-slate-700">{fmtTime(s.start_time)}</div>
                    <div className="min-w-[200px] flex-1 text-sm">
                      <Link href={`/students/${s.student_id}`} className="font-medium hover:text-indigo-700">{s.student}</Link>
                      <span className="ml-2 rounded bg-indigo-50 px-1.5 py-0.5 text-xs text-indigo-700">{s.instrument}</span>
                      <div className="text-slate-500">{s.teacher} · {s.duration_min} min{s.start_date > today && ` · starts ${s.start_date}`}</div>
                    </div>
                    <SlotActions id={s.id} teacherId={s.teacher_id} teachers={teachers} back={here} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
