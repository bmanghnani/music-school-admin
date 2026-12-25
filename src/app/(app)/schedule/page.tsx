import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { WEEKDAYS_SHORT, todayIST, weekdayOf } from "@/lib/dates";
import { activeInstruments, activeStudents, activeTeachers } from "@/lib/lookups";
import { endSchedule } from "@/app/actions";
import { Card, Field, Flash, PageHeader, btn, btnGhost, input, one, type SP } from "@/components/ui";
import { ScheduleForm } from "@/components/schedule-form";
import { PencilIcon, PlusIcon, TrashIcon, iconBtnBlue, iconBtnRed } from "@/components/icons";

type Slot = { id: number; weekday: number; start_time: string; end_time: string; student_id: number; student: string; teacher: string; instrument: string; start_date: string };

const ORDER = [1, 2, 3, 4, 5, 6, 0];

export default async function SchedulePage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const today = todayIST();
  const teacherF = Number(one(sp.teacher)) || 0;
  const instF = Number(one(sp.instrument)) || 0;
  const adding = one(sp.add) === "1" || !!one(sp.err);

  const where = ["(s.end_date IS NULL OR s.end_date >= ?)", "st.active = 1"];
  const params: (string | number)[] = [today];
  if (teacherF) { where.push("s.teacher_id = ?"); params.push(teacherF); }
  if (instF) { where.push("s.instrument_id = ?"); params.push(instF); }

  const [slots, students, teachers, instruments] = await Promise.all([
    query<Slot>(
      `SELECT s.id, s.weekday, TIME_FORMAT(s.start_time, '%H:%i') AS start_time,
              TIME_FORMAT(ADDTIME(s.start_time, SEC_TO_TIME(s.duration_min * 60)), '%H:%i') AS end_time,
              s.student_id, st.name AS student, t.name AS teacher, i.name AS instrument, s.start_date
       FROM schedules s JOIN students st ON st.id = s.student_id JOIN teachers t ON t.id = s.teacher_id JOIN instruments i ON i.id = s.instrument_id
       WHERE ${where.join(" AND ")}
       ORDER BY s.start_time, t.name, st.name`,
      params,
    ),
    activeStudents(),
    activeTeachers(),
    activeInstruments(),
  ]);
  const qs = `${teacherF ? `&teacher=${teacherF}` : ""}${instF ? `&instrument=${instF}` : ""}`;
  const here = `/schedule?x=1${qs}`;
  const todayDow = weekdayOf(today);
  const teacherName = teachers.find((t) => t.id === teacherF)?.name;

  return (
    <div>
      <PageHeader title={`Weekly timetable — ${teacherName ?? "all teachers"}`} sub={`${slots.length} weekly slots. Classes are created from these automatically each day.`}>
        <Link href={adding ? `/schedule?x=1${qs}` : `/schedule?add=1${qs}`} className={btn}><PlusIcon /> Add slot</Link>
      </PageHeader>
      <Flash msg={one(sp.msg)} err={one(sp.err)} />

      {adding && (
        <Card title="New weekly slot" className="mb-6">
          {students.length === 0 || teachers.length === 0 ? (
            <p className="text-sm text-slate-500">
              Add at least one <Link href="/students" className="text-indigo-700 underline">student</Link> and one <Link href="/teachers" className="text-indigo-700 underline">teacher</Link> first.
            </p>
          ) : (
            <ScheduleForm back={`/schedule?add=1${qs}`} students={students} teachers={teachers} instruments={instruments} today={today} />
          )}
        </Card>
      )}

      <form className="mb-5 flex flex-wrap items-end gap-2">
        <Field label="Teacher">
          <select name="teacher" defaultValue={teacherF || ""} className={input}>
            <option value="">All teachers</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Instrument / course">
          <select name="instrument" defaultValue={instF || ""} className={input}>
            <option value="">All</option>
            {instruments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <button className={btnGhost}>Filter</button>
        {(teacherF || instF) ? <Link href="/schedule" className="pb-2 text-sm text-indigo-700">Clear</Link> : null}
      </form>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ORDER.map((d) => {
          const list = slots.filter((s) => s.weekday === d);
          return (
            <div key={d} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className={`flex items-center justify-between border-b border-slate-200 px-4 py-2.5 ${d === todayDow ? "bg-ink text-white" : "bg-cream"}`}>
                <span className={`font-mono text-[11px] font-medium uppercase tracking-[0.2em] ${d === todayDow ? "text-white" : "text-slate-600"}`}>{WEEKDAYS_SHORT[d]}{d === todayDow && " · today"}</span>
                <span className={`font-mono text-[11px] ${d === todayDow ? "text-white/70" : "text-slate-400"}`}>{list.length}</span>
              </div>
              <div className="flex flex-col gap-2.5 p-3">
                {list.length === 0 && <p className="py-4 text-center font-mono text-[11px] uppercase tracking-[0.15em] text-slate-400">No classes</p>}
                {list.map((s) => (
                  <div key={s.id} className="rounded-xl border border-indigo-100 bg-[#f8fafd] px-3 py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-indigo-700">{s.start_time}–{s.end_time}</span>
                      <span className="flex gap-1">
                        <Link href={`/students/${s.student_id}`} title="Edit (change teacher or time)" className={iconBtnBlue}><PencilIcon /></Link>
                        <form action={endSchedule}>
                          <input type="hidden" name="id" value={s.id} />
                          <input type="hidden" name="back" value={here} />
                          <button title="Stop this weekly slot" className={iconBtnRed}><TrashIcon /></button>
                        </form>
                      </span>
                    </div>
                    <Link href={`/students/${s.student_id}`} className="mt-0.5 block font-semibold text-ink hover:underline">{s.student}</Link>
                    <div className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-slate-500">
                      {s.teacher} · {s.instrument}{s.start_date > today && ` · from ${s.start_date}`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
