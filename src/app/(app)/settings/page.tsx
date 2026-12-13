import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { addInstrument, addStaff, resetStaffPassword, setInstrumentActive, setInstrumentFee, setStaffActive, setStaffRole } from "@/app/actions";
import { Card, Field, Flash, PageHeader, btn, input, one, type SP } from "@/components/ui";

export default async function SettingsPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const [instruments, users] = await Promise.all([
    query<{ id: number; name: string; default_fee: number | null; class_fee: number | null; active: number }>("SELECT id, name, default_fee, class_fee, active FROM instruments ORDER BY active DESC, name"),
    me.role === "admin"
      ? query<{ id: number; name: string; email: string; role: string; active: number }>("SELECT id, name, email, role, active FROM users ORDER BY active DESC, name")
      : Promise.resolve([]),
  ]);
  const small = "rounded-md border border-slate-300 px-2 py-1 text-xs";

  return (
    <div className="space-y-5">
      <PageHeader title="Settings"><Link href="/account" className="text-sm text-indigo-600">Change my password</Link></PageHeader>
      <Flash msg={one(sp.msg)} err={one(sp.err)} />

      <Card title="Instruments / courses and default fees">
        <p className="mb-3 text-sm text-slate-500"><b>Monthly</b> is for one class a week (about 4 classes a month); a student with two weekly slots is charged twice this unless their own fee is set. <b>Per class</b> is used for students on per-class billing; if left blank it is the monthly fee ÷ 4. Each student&apos;s fee type and own rates are set on their page.</p>
        <div className="divide-y divide-slate-100">
          {instruments.map((i) => (
            <div key={i.id} className={`flex flex-wrap items-center gap-3 py-2 text-sm ${i.active ? "" : "opacity-50"}`}>
              <div className="w-40 font-medium">{i.name}</div>
              <form action={setInstrumentFee} className="flex items-center gap-1">
                <input type="hidden" name="id" value={i.id} />
                <span className="text-slate-500">Monthly ₹</span>
                <input name="default_fee" defaultValue={i.default_fee ?? ""} inputMode="numeric" className={`${small} w-20`} />
                <span className="ml-2 text-slate-500">Per class ₹</span>
                <input name="class_fee" defaultValue={i.class_fee ?? ""} placeholder={i.default_fee ? String(Math.round(i.default_fee / 4)) : ""} inputMode="numeric" className={`${small} w-20`} />
                <button className={small}>Save</button>
              </form>
              <form action={setInstrumentActive} className="ml-auto">
                <input type="hidden" name="id" value={i.id} />
                <input type="hidden" name="active" value={i.active ? "0" : "1"} />
                <button className="text-xs text-slate-500 hover:text-red-600">{i.active ? "Hide" : "Show again"}</button>
              </form>
            </div>
          ))}
        </div>
        <form action={addInstrument} className="mt-3 flex flex-wrap items-end gap-2">
          <Field label="New instrument or course"><input name="name" required className={input} /></Field>
          <Field label="Monthly fee ₹"><input name="default_fee" inputMode="numeric" className={input} /></Field>
          <Field label="Per-class fee ₹"><input name="class_fee" inputMode="numeric" className={input} /></Field>
          <button className={btn}>Add</button>
        </form>
      </Card>

      {me.role === "admin" && (
        <Card title="Staff logins">
          <div className="divide-y divide-slate-100">
            {users.map((u) => (
              <div key={u.id} className={`flex flex-wrap items-center gap-3 py-2 text-sm ${u.active ? "" : "opacity-50"}`}>
                <div className="min-w-[220px] flex-1"><b>{u.name}</b> <span className="text-slate-500">{u.email}</span>{u.id === me.id && <span className="text-xs text-slate-400"> (you)</span>}</div>
                {u.id !== me.id && (
                  <>
                    <form action={setStaffRole} className="flex items-center gap-1">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} className={small}><option value="staff">Staff</option><option value="admin">Admin</option></select>
                      <button className={small}>Set</button>
                    </form>
                    <form action={resetStaffPassword} className="flex items-center gap-1">
                      <input type="hidden" name="id" value={u.id} />
                      <input name="password" type="text" minLength={8} placeholder="New password" className={`${small} w-32`} />
                      <button className={small}>Reset</button>
                    </form>
                    <form action={setStaffActive}>
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="active" value={u.active ? "0" : "1"} />
                      <button className="text-xs text-slate-500 hover:text-red-600">{u.active ? "Disable" : "Enable"}</button>
                    </form>
                  </>
                )}
              </div>
            ))}
          </div>
          <form action={addStaff} className="mt-4 grid gap-3 sm:grid-cols-5">
            <Field label="Name"><input name="name" required className={input} /></Field>
            <Field label="Email (login)"><input name="email" type="email" required className={input} /></Field>
            <Field label="Password"><input name="password" type="text" minLength={8} required className={input} /></Field>
            <Field label="Role"><select name="role" className={input}><option value="staff">Staff</option><option value="admin">Admin</option></select></Field>
            <div className="flex items-end"><button className={btn}>Create login</button></div>
          </form>
          <p className="mt-2 text-xs text-slate-500">Staff can do everything except manage logins and delete fee payments. Admins can do both.</p>
        </Card>
      )}
    </div>
  );
}
