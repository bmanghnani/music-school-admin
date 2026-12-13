import { changeScheduleTeacher, endSchedule } from "@/app/actions";
import { teacherLabel, type Opt } from "@/lib/lookups";

export function SlotActions({ id, teacherId, teachers, back }: { id: number; teacherId: number; teachers: Opt[]; back: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <form action={changeScheduleTeacher} className="flex items-center gap-1">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="back" value={back} />
        <select name="teacher_id" defaultValue={teacherId} className="rounded-md border border-slate-300 px-2 py-1 text-xs">
          {teachers.map((t) => <option key={t.id} value={t.id}>{teacherLabel(t)}</option>)}
        </select>
        <button className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50">Change teacher</button>
      </form>
      <form action={endSchedule}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="back" value={back} />
        <button className="rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50">Stop slot</button>
      </form>
    </div>
  );
}
