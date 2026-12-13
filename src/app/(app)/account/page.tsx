import { requireUser } from "@/lib/auth";
import { changeMyPassword } from "@/app/actions";
import { Card, Field, Flash, PageHeader, btn, input, one, type SP } from "@/components/ui";

export default async function AccountPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  return (
    <div className="max-w-md">
      <PageHeader title="My account" sub={`${me.name} · ${me.email} · ${me.role}`} />
      <Flash msg={one(sp.msg)} err={one(sp.err)} />
      <Card title="Change password">
        <form action={changeMyPassword} className="space-y-3">
          <Field label="Current password"><input name="current" type="password" required className={input} /></Field>
          <Field label="New password (8+ characters)"><input name="password" type="password" minLength={8} required className={input} /></Field>
          <button className={btn}>Change password</button>
        </form>
      </Card>
    </div>
  );
}
