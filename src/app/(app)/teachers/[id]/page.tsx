import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { WEEKDAYS, fmtTime, todayIST } from "@/lib/dates";
import { activeTeachers } from "@/lib/lookups";
import { setTeacherActive } from "@/app/actions";
import { Card, Flash, PageHeader, btnGhost, one, type SP } from "@/components/ui";
import { TeacherForm, type TeacherData } from "@/components/teacher-form";
import { SlotActions } from "@/components/slot-actions";

export default async function TeacherPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const t = await queryOne<TeacherData & { id: number; name: string; active: number }>("SELECT * FROM teachers WHERE id=?", [id]);
  if (!t) notFound();
  const today = todayIST();
  const back = `/teachers/${id}`;
  const [slots, teachers] = await Promise.all([
    query<{ id: number; weekday: number; start_time: string; duration_min: number; student_id: number; student: string; instrument: string }>(
      `SELECT s.id, s.weekday, TIME_FORMAT(s.start_time,'%H:%i') AS start_time, s.duration_min, s.student_id, st.name AS student, i.name AS instrument
       FROM schedules s JOIN students st ON st.id=s.student_id JOIN instruments i ON i.id=s.instrument_id
       WHERE s.teacher_id=? AND st.active=1 AND (s.end_date IS NULL OR s.end_date >= ?) ORDER BY FIELD(s.weekday,1,2,3,4,5,6,0), s.start_time`,
      [id, today],
    ),
    activeTeachers(),
  ]);
  const hours = slots.reduce((a, s) => a + s.duration_min, 0) / 60;

  return (
    <div className="space-y-5">
      <PageHeader large title={t.name} sub={<>{t.employment === "full_time" ? "Full time" : "Part time"} · {t.active ? "Active" : <span className="text-red-600">Inactive</span>}{t.instruments && ` · ${t.instruments}`}{t.phone && ` · ${t.phone}`}</>}>
        <Link href="/teachers" className={btnGhost}>← All teachers</Link>
        <Link href={`/reports?teacher=${id}`} className={btnGhost}>Monthly classes</Link>
        <form action={setTeacherActive}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="active" value={t.active ? "0" : "1"} />
          <input type="hidden" name="back" value={back} />
          <button className={btnGhost}>{t.active ? "Mark inactive" : "Re-activate"}</button>
        </form>
      </PageHeader>
      <Flash msg={one(sp.msg)} err={one(sp.err)} />
      <Card title={`Weekly timetable · ${slots.length} slots · ${hours.toFixed(1)} hrs/week`}>
        {slots.length === 0 ? <p className="text-sm text-slate-500">No weekly slots. Assign classes from a student&apos;s page or the Weekly schedule.</p> : (
          <div className="divide-y divide-slate-100">
            {slots.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm">
                <div className="w-40 font-medium">{WEEKDAYS[s.weekday]} {fmtTime(s.start_time)}</div>
                <div className="flex-1"><Link href={`/students/${s.student_id}`} className="hover:text-indigo-700">{s.student}</Link> <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-xs text-indigo-700">{s.instrument}</span> · {s.duration_min} min</div>
                <SlotActions id={s.id} teacherId={id} teachers={teachers} back={back} />
              </div>
            ))}
          </div>
        )}
      </Card>
      <details>
        <summary className="cursor-pointer text-sm font-medium text-indigo-700">Edit teacher details</summary>
        <Card className="mt-3"><TeacherForm t={t} back={back} /></Card>
      </details>
    </div>
  );
}
