import { saveStudent } from "@/app/actions";
import { Field, btn, input } from "./ui";

export type StudentData = { id?: number; name?: string; phone?: string | null; guardian_name?: string | null; email?: string | null; joined_on?: string | null; fee_type?: string; monthly_fee?: number | null; class_fee?: number | null; notes?: string | null };

export function StudentForm({ s = {}, back, submit = "Save" }: { s?: StudentData; back: string; submit?: string }) {
  return (
    <form action={saveStudent} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="id" value={s.id ?? ""} />
      <input type="hidden" name="back" value={back} />
      <Field label="Student name"><input name="name" required defaultValue={s.name ?? ""} className={input} /></Field>
      <Field label="Phone"><input name="phone" defaultValue={s.phone ?? ""} className={input} /></Field>
      <Field label="Parent / guardian"><input name="guardian_name" defaultValue={s.guardian_name ?? ""} className={input} /></Field>
      <Field label="Email"><input name="email" type="email" defaultValue={s.email ?? ""} className={input} /></Field>
      <Field label="Joined on"><input name="joined_on" type="date" defaultValue={s.joined_on ?? ""} className={input} /></Field>
      <Field label="Fee type">
        <select name="fee_type" defaultValue={s.fee_type ?? "monthly"} className={input}>
          <option value="monthly">Monthly (fixed)</option>
          <option value="per_class">Per class (pay for classes taken)</option>
        </select>
      </Field>
      <Field label="Monthly fee ₹ (blank = instrument default)"><input name="monthly_fee" inputMode="numeric" defaultValue={s.monthly_fee ?? ""} placeholder="e.g. 3500" className={input} /></Field>
      <Field label="Per-class fee ₹ (blank = instrument default)"><input name="class_fee" inputMode="numeric" defaultValue={s.class_fee ?? ""} placeholder="e.g. 900" className={input} /></Field>
      <Field label="Notes" className="sm:col-span-2"><input name="notes" defaultValue={s.notes ?? ""} className={input} /></Field>
      <div className="flex items-end justify-end"><button className={btn}>{submit}</button></div>
    </form>
  );
}
