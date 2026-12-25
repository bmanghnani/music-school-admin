import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { ensureClasses } from "@/lib/classes";
import { addDays, fmtDate, fmtTime, isDate, todayIST } from "@/lib/dates";
import { activeInstruments, activeStudents, activeTeachers, teacherLabel } from "@/lib/lookups";
import { addOneOffClass, deleteClass, markClass } from "../actions";
import { Card, Empty, Field, Flash, PageHeader, StatusBadge, btn, btnGhost, btnSmall, input, one, type SP } from "@/components/ui";

type Row = {
  id: number;
  schedule_id: number | null;
  start_time: string;
  duration_min: number;
  status: string;
  notes: string | null;
  student_id: number;
  student: string;
  instrument: string;
  instrument_id: number;
  scheduled_teacher_id: number;
  scheduled_teacher: string;
  actual_teacher_id: number | null;
  actual_teacher: string | null;
};

export default async function Dashboard({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const today = todayIST();
  const date = isDate(one(sp.date)) ? one(sp.date)! : today;
  const teacherF = Number(one(sp.teacher)) || 0;
  const instF = Number(one(sp.instrument)) || 0;
  const pendingOnly = one(sp.pending) === "1";

  await ensureClasses(date, date);
  const [rows, teachers, instruments, students, leadsDue, demos] = await Promise.all([
    query<Row>(
      `SELECT c.id, c.schedule_id, TIME_FORMAT(c.start_time, '%H:%i') AS start_time, c.duration_min, c.status, c.notes,
              c.student_id, s.name AS student, i.name AS instrument, c.instrument_id,
              c.scheduled_teacher_id, t.name AS scheduled_teacher, c.actual_teacher_id, a.name AS actual_teacher
       FROM classes c
       JOIN students s ON s.id = c.student_id
       JOIN instruments i ON i.id = c.instrument_id
       JOIN teachers t ON t.id = c.scheduled_teacher_id
       LEFT JOIN teachers a ON a.id = c.actual_teacher_id
       WHERE c.class_date = ?
       ORDER BY c.start_time, i.name, s.name`,
      [date],
    ),
    activeTeachers(),
    activeInstruments(),
    activeStudents(),
    query<{ n: number }>("SELECT COUNT(*) AS n FROM leads WHERE follow_up_on <= ? AND status NOT IN ('enrolled','lost')", [today]),
    query<{ id: number; name: string; t: string; instruments: string | null; teacher: string | null; demo_outcome: string | null }>(
      `SELECT l.id, l.name, TIME_FORMAT(l.demo_at, '%H:%i') AS t, l.instruments, tt.name AS teacher, l.demo_outcome
       FROM leads l LEFT JOIN teachers tt ON tt.id = l.demo_teacher_id
       WHERE DATE(l.demo_at) = ? AND l.status <> 'lost' ORDER BY l.demo_at`,
      [date],
    ),
  ]);
  const followUps = Number(leadsDue[0]?.n ?? 0);

  const counts = { total: rows.length, taken: 0, scheduled: 0, student_absent: 0, cancelled: 0 } as Record<string, number>;
  for (const r of rows) counts[r.status]++;
  const shown = rows.filter(
    (r) =>
      (!teacherF || r.scheduled_teacher_id === teacherF || r.actual_teacher_id === teacherF) &&
      (!instF || r.instrument_id === instF) &&
      (!pendingOnly || r.status === "scheduled"),
  );

  const qs = (extra: Record<string, string | number>) => {
    const p = new URLSearchParams();
    const base: Record<string, string | number> = { date, ...(teacherF ? { teacher: teacherF } : {}), ...(instF ? { instrument: instF } : {}), ...(pendingOnly ? { pending: 1 } : {}), ...extra };
    for (const [k, v] of Object.entries(base)) if (v !== "" && v !== 0) p.set(k, String(v));
    return `/?${p.toString()}`;
  };
  const here = qs({});

  // Group by time slot for an easy-to-scan board.
  const groups = new Map<string, Row[]>();
  for (const r of shown) groups.set(r.start_time, [...(groups.get(r.start_time) ?? []), r]);

  return (
    <div>
      <PageHeader
        title={date === today ? "Today's classes" : "Classes"}
        sub={<>{fmtDate(date)}{date === today && " · today"}</>}
      >
        <Link href={qs({ date: addDays(date, -1) })} className={btnGhost}>← Prev</Link>
        {date !== today && <Link href={qs({ date: today })} className={btnGhost}>Today</Link>}
        <Link href={qs({ date: addDays(date, 1) })} className={btnGhost}>Next →</Link>
        <form className="flex gap-2">
          <input type="date" name="date" defaultValue={date} className={input} />
          <button className={btnGhost}>Go</button>
        </form>
      </PageHeader>

      <Flash msg={one(sp.msg)} err={one(sp.err)} />
      {followUps > 0 && (
        <Link href="/enquiries?view=due" className="mb-4 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100">
          <span>📞 <b>{followUps}</b> enquir{followUps === 1 ? "y needs" : "ies need"} a follow-up today</span>
          <span className="font-medium">View →</span>
        </Link>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Scheduled", counts.total, "text-slate-900"],
          ["Pending", counts.scheduled, "text-slate-600"],
          ["Taken", counts.taken, "text-emerald-700"],
          ["Student absent", counts.student_absent, "text-amber-700"],
          ["Cancelled", counts.cancelled, "text-red-700"],
        ].map(([label, n, cls]) => (
          <div key={label as string} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">{label}</div>
            <div className={`text-2xl font-semibold ${cls}`}>{n}</div>
          </div>
        ))}
      </div>

      {demos.length > 0 && (
        <div className="mb-5 rounded-xl border border-violet-200 bg-violet-50 p-3">
          <div className="mb-1.5 text-sm font-semibold text-violet-900">🎯 Demo classes{date === today ? " today" : ""} · {demos.length}</div>
          <ul className="space-y-1 text-sm">
            {demos.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-x-2">
                <span className="w-20 font-medium">{d.t !== "00:00" ? fmtTime(d.t) : "—"}</span>
                <Link href={`/enquiries/${d.id}`} className="font-medium text-violet-800 hover:underline">{d.name}</Link>
                <span className="text-slate-600">{d.instruments ?? ""}{d.teacher ? ` · with ${d.teacher}` : " · no teacher yet"}</span>
                {d.demo_outcome ? <span className="text-xs text-slate-500">({d.demo_outcome === "attended" ? "done" : "didn't come"})</span> : <Link href={`/enquiries/${d.id}`} className="text-xs text-violet-700 underline">add feedback</Link>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <form className="mb-4 flex flex-wrap items-end gap-2">
        <input type="hidden" name="date" value={date} />
        <Field label="Teacher">
          <select name="teacher" defaultValue={teacherF || ""} className={input}>
            <option value="">All teachers</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Instrument / course">
          <select name="instrument" defaultValue={instF || ""} className={input}>
            <option value="">All instruments</option>
            {instruments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 pb-2 text-sm text-slate-600">
          <input type="checkbox" name="pending" value="1" defaultChecked={pendingOnly} /> Pending only
        </label>
        <button className={btnGhost}>Filter</button>
        {(teacherF || instF || pendingOnly) ? <Link href={`/?date=${date}`} className="pb-2 text-sm text-indigo-600">Clear</Link> : null}
      </form>

      {shown.length === 0 ? (
        <Empty>
          {rows.length === 0 ? <>No classes on this day. Add weekly slots under <Link className="text-indigo-600" href="/schedule">Weekly schedule</Link>.</> : "No classes match these filters."}
        </Empty>
      ) : (
        <div className="space-y-4">
          {[...groups.entries()].map(([time, list]) => (
            <div key={time}>
              <div className="mb-1.5 text-sm font-semibold text-slate-500">{fmtTime(time)} <span className="font-normal">· {list.length} class{list.length > 1 ? "es" : ""}</span></div>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {list.map((r) => <ClassRow key={r.id} r={r} teachers={teachers} back={here} />)}
              </div>
            </div>
          ))}
        </div>
      )}

      <details className="mt-6">
        <summary className="cursor-pointer text-sm font-medium text-indigo-700">+ Add an extra / make-up class</summary>
        <Card className="mt-3">
          <form action={addOneOffClass} className="grid gap-3 sm:grid-cols-3">
            <input type="hidden" name="back" value={here} />
            <Field label="Student">
              <select name="student_id" required className={input} defaultValue="">
                <option value="" disabled>Choose…</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Instrument / course">
              <select name="instrument_id" required className={input} defaultValue="">
                <option value="" disabled>Choose…</option>
                {instruments.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Teacher">
              <select name="teacher_id" required className={input} defaultValue="">
                <option value="" disabled>Choose…</option>
                {teachers.map((s) => <option key={s.id} value={s.id}>{teacherLabel(s)}</option>)}
              </select>
            </Field>
            <Field label="Date"><input type="date" name="class_date" defaultValue={date} required className={input} /></Field>
            <Field label="Start time"><input type="time" name="start_time" required className={input} /></Field>
            <Field label="Duration (min)"><input type="number" name="duration_min" defaultValue={60} min={15} max={240} className={input} /></Field>
            <Field label="Note (optional)" className="sm:col-span-2"><input name="notes" placeholder="e.g. Make-up for 10 Dec" className={input} /></Field>
            <div className="flex items-end"><button className={btn}>Add class</button></div>
          </form>
        </Card>
      </details>
    </div>
  );
}

function ClassRow({ r, teachers, back }: { r: Row; teachers: { id: number; name: string }[]; back: string }) {
  const substituted = r.status === "taken" && r.actual_teacher_id && r.actual_teacher_id !== r.scheduled_teacher_id;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-[200px] flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/students/${r.student_id}`} className="font-medium text-slate-900 hover:text-indigo-700">{r.student}</Link>
          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700">{r.instrument}</span>
          <StatusBadge status={r.status} />
          {!r.schedule_id && <span className="text-xs text-slate-400">extra class</span>}
        </div>
        <div className="mt-0.5 text-sm text-slate-500">
          {r.scheduled_teacher}
          {substituted && <span className="text-amber-700"> · covered by <b>{r.actual_teacher}</b></span>}
          {" · "}{r.duration_min} min
          {r.notes && <span className="text-slate-400"> · {r.notes}</span>}
        </div>
      </div>
      <form action={markClass} className="flex flex-wrap items-center gap-1.5">
        <input type="hidden" name="id" value={r.id} />
        <input type="hidden" name="back" value={back} />
        {r.status === "scheduled" ? (
          <>
            <select name="actual_teacher_id" defaultValue={r.scheduled_teacher_id} className="rounded-md border border-slate-300 px-2 py-1.5 text-xs" title="Who took the class">
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.id === r.scheduled_teacher_id ? t.name : `Sub: ${t.name}`}</option>
              ))}
            </select>
            <button name="status" value="taken" className={`${btnSmall} bg-emerald-600 text-white hover:bg-emerald-700`}>Taken</button>
            <button name="status" value="student_absent" className={`${btnSmall} bg-amber-100 text-amber-800 hover:bg-amber-200`}>Student absent</button>
            <button name="status" value="cancelled" className={`${btnSmall} bg-red-50 text-red-700 hover:bg-red-100`}>Cancel</button>
          </>
        ) : (
          <button name="status" value="scheduled" className={`${btnSmall} border border-slate-300 text-slate-600 hover:bg-slate-50`}>Undo</button>
        )}
      </form>
      {!r.schedule_id && r.status === "scheduled" && (
        <form action={deleteClass}>
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="back" value={back} />
          <button className="text-xs text-slate-400 hover:text-red-600" title="Remove this extra class">✕</button>
        </form>
      )}
    </div>
  );
}
