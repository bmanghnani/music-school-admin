import { addSchedule } from "@/app/actions";
import { Field, btn, input } from "./ui";
import { WEEKDAYS_SHORT } from "@/lib/dates";
import { teacherLabel, type Opt } from "@/lib/lookups";

export function ClassFields({ teachers, instruments, today, required = true }: { teachers: Opt[]; instruments: Opt[]; today: string; required?: boolean }) {
  return (
    <>
      <Field label="Instrument / course">
        <select name="instrument_id" required={required} defaultValue="" className={input}>
          <option value="" disabled={required}>{required ? "Choose…" : "— none yet —"}</option>
          {instruments.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      <Field label="Teacher">
        <select name="teacher_id" required={required} defaultValue="" className={input}>
          <option value="" disabled={required}>{required ? "Choose…" : "— assign later —"}</option>
          {teachers.map((s) => <option key={s.id} value={s.id}>{teacherLabel(s)}</option>)}
        </select>
      </Field>
      <Field label="Start time"><input type="time" name="start_time" required={required} className={input} /></Field>
      <div className="sm:col-span-3">
        <div className="mb-1 text-sm font-medium text-slate-600">Days of the week</div>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <label key={d} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50">
              <input type="checkbox" name="weekday" value={d} className="accent-indigo-600" /> {WEEKDAYS_SHORT[d]}
            </label>
          ))}
        </div>
      </div>
      <Field label="Duration (min)"><input type="number" name="duration_min" defaultValue={60} min={15} max={240} className={input} /></Field>
      <Field label="Starts from"><input type="date" name="start_date" defaultValue={today} className={input} /></Field>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" name="allow_overlap" value="1" /> Allow overlap (group class)
      </label>
    </>
  );
}

export function ScheduleForm({
  back,
  students,
  teachers,
  instruments,
  fixedStudent,
  today,
}: {
  back: string;
  students?: Opt[];
  teachers: Opt[];
  instruments: Opt[];
  fixedStudent?: number;
  today: string;
}) {
  return (
    <form action={addSchedule} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="back" value={back} />
      {fixedStudent ? (
        <input type="hidden" name="student_id" value={fixedStudent} />
      ) : (
        <Field label="Student">
          <select name="student_id" required defaultValue="" className={input}>
            <option value="" disabled>Choose…</option>
            {students?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      )}
      <ClassFields teachers={teachers} instruments={instruments} today={today} />
      <div className="flex items-end justify-end"><button className={btn}>Add weekly slot</button></div>
    </form>
  );
}
