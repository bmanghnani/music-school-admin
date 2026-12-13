import { saveStudent } from "@/app/actions";
import { Field, btn, input } from "./ui";
import { ClassFields } from "./schedule-form";
import type { Opt } from "@/lib/lookups";

export type StudentData = { id?: number; name?: string; phone?: string | null; guardian_name?: string | null; email?: string | null; joined_on?: string | null; fee_type?: string; monthly_fee?: number | null; class_fee?: number | null; notes?: string | null };

export function StudentForm({ s = {}, back, submit = "Save", assign }: { s?: StudentData; back: string; submit?: string; assign?: { teachers: Opt[]; instruments: Opt[]; today: string } }) {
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
      {assign && (
        <>
          <div className="mt-2 border-t border-slate-100 pt-3 text-sm font-semibold text-slate-700 sm:col-span-3">
            Weekly class and teacher <span className="font-normal text-slate-400">(optional, you can also add it later)</span>
          </div>
          <ClassFields teachers={assign.teachers} instruments={assign.instruments} today={assign.today} required={false} />
        </>
      )}
      <div className={`flex items-end justify-end ${assign ? "sm:col-span-3" : ""}`}><button className={btn}>{submit}</button></div>
    </form>
  );
}
