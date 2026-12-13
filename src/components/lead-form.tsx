import { createLead, updateLead } from "@/app/actions";
import { LEAD_SOURCES, LEAD_SOURCE_LABEL } from "@/lib/leads";
import type { Opt } from "@/lib/lookups";
import { Field, btn, input } from "./ui";

export type LeadData = {
  id?: number; name?: string; phone?: string | null; email?: string | null; guardian_name?: string | null; age?: string | null;
  instruments?: string | null; source?: string; preferred_time?: string | null; owner_id?: number | null; follow_up_on?: string | null;
};

export function LeadForm({ l = {}, instruments, staff, back, meId, today }: { l?: LeadData; instruments: Opt[]; staff: Opt[]; back: string; meId: number; today: string }) {
  const isNew = !l.id;
  const chosen = new Set((l.instruments ?? "").split(",").map((s) => s.trim()).filter(Boolean));
  return (
    <form action={isNew ? createLead : updateLead} className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="id" value={l.id ?? ""} />
      <input type="hidden" name="back" value={back} />
      <Field label="Name"><input name="name" required defaultValue={l.name ?? ""} className={input} /></Field>
      <Field label="Phone"><input name="phone" defaultValue={l.phone ?? ""} className={input} /></Field>
      <Field label="Email"><input name="email" type="email" defaultValue={l.email ?? ""} className={input} /></Field>
      <Field label="Parent / guardian"><input name="guardian_name" defaultValue={l.guardian_name ?? ""} className={input} /></Field>
      <Field label="Age"><input name="age" defaultValue={l.age ?? ""} placeholder="e.g. 9 or Adult" className={input} /></Field>
      <Field label="Source">
        <select name="source" defaultValue={l.source ?? "walk_in"} className={input}>
          {LEAD_SOURCES.map((s) => <option key={s} value={s}>{LEAD_SOURCE_LABEL[s]}</option>)}
        </select>
      </Field>
      <div className="sm:col-span-3">
        <div className="mb-1 text-sm font-medium text-slate-600">Interested in</div>
        <div className="flex flex-wrap gap-2">
          {instruments.map((i) => (
            <label key={i.id} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50">
              <input type="checkbox" name="instruments" value={i.name} defaultChecked={chosen.has(i.name)} className="accent-indigo-600" /> {i.name}
            </label>
          ))}
        </div>
      </div>
      <Field label="Preferred days / time"><input name="preferred_time" defaultValue={l.preferred_time ?? ""} placeholder="e.g. Weekends, evenings" className={input} /></Field>
      <Field label="Handled by">
        <select name="owner_id" defaultValue={l.owner_id ?? (isNew ? meId : "")} className={input}>
          <option value="">— nobody —</option>
          {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </Field>
      {isNew ? (
        <Field label="Follow up on"><input type="date" name="follow_up_on" defaultValue={today} className={input} /></Field>
      ) : <div />}
      {isNew && (
        <Field label="Comment" className="sm:col-span-3">
          <textarea name="comment" rows={2} placeholder="What did they ask about? Any notes from the call…" className={input} />
        </Field>
      )}
      <div className="flex items-center justify-between gap-3 sm:col-span-3">
        {isNew ? (
          <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="allow_duplicate" value="1" /> Save anyway if the phone number already exists</label>
        ) : <span />}
        <button className={btn}>{isNew ? "Add enquiry" : "Save details"}</button>
      </div>
    </form>
  );
}
