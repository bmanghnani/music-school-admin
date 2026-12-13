import { saveTeacher } from "@/app/actions";
import { Field, btn, input } from "./ui";

export type TeacherData = { id?: number; name?: string; phone?: string | null; email?: string | null; instruments?: string | null; employment?: string; notes?: string | null };

export function TeacherForm({ t = {}, back, submit = "Save" }: { t?: TeacherData; back: string; submit?: string }) {
  return (
    <form action={saveTeacher} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="id" value={t.id ?? ""} />
      <input type="hidden" name="back" value={back} />
      <Field label="Teacher name"><input name="name" required defaultValue={t.name ?? ""} className={input} /></Field>
      <Field label="Phone"><input name="phone" defaultValue={t.phone ?? ""} className={input} /></Field>
      <Field label="Email"><input name="email" type="email" defaultValue={t.email ?? ""} className={input} /></Field>
      <Field label="Teaches (instruments)"><input name="instruments" defaultValue={t.instruments ?? ""} placeholder="e.g. Guitar, Ukulele" className={input} /></Field>
      <Field label="Employment">
        <select name="employment" defaultValue={t.employment ?? "part_time"} className={input}>
          <option value="full_time">Full time</option>
          <option value="part_time">Part time</option>
        </select>
      </Field>
      <Field label="Notes"><input name="notes" defaultValue={t.notes ?? ""} className={input} /></Field>
      <div className="flex items-end justify-end sm:col-span-2"><button className={btn}>{submit}</button></div>
    </form>
  );
}
