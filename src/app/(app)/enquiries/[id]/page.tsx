import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { fmtDate, fmtTime, todayIST } from "@/lib/dates";
import { activeInstruments } from "@/lib/lookups";
import { LEAD_SOURCE_LABEL, LEAD_STATUSES, LEAD_STATUS_LABEL, LEAD_STATUS_STYLE } from "@/lib/leads";
import { addLeadComment, convertLead, updateLeadProgress } from "@/app/actions";
import { Card, Field, Flash, PageHeader, btn, btnGhost, input, one, type SP } from "@/components/ui";
import { LeadForm, type LeadData } from "@/components/lead-form";

type Lead = LeadData & {
  id: number; name: string; status: string; source: string; lost_reason: string | null; demo_date: string | null; demo_time: string | null;
  student_id: number | null; owner: string | null; added_by: string | null; created_at: string;
};

export default async function EnquiryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const me = await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const l = await queryOne<Lead>(
    `SELECT l.*, DATE_FORMAT(l.demo_at, '%Y-%m-%d') AS demo_date, DATE_FORMAT(l.demo_at, '%H:%i') AS demo_time,
            o.name AS owner, c.name AS added_by, DATE_FORMAT(l.created_at, '%Y-%m-%d %H:%i') AS created_at
     FROM leads l LEFT JOIN users o ON o.id = l.owner_id LEFT JOIN users c ON c.id = l.created_by WHERE l.id = ?`,
    [id],
  );
  if (!l) notFound();
  const today = todayIST();
  const [notes, instruments, staff] = await Promise.all([
    query<{ id: number; body: string; is_system: number; author: string | null; at: string }>(
      `SELECT n.id, n.body, n.is_system, u.name AS author, DATE_FORMAT(n.created_at, '%Y-%m-%d %H:%i') AS at
       FROM lead_notes n LEFT JOIN users u ON u.id = n.user_id WHERE n.lead_id = ? ORDER BY n.id DESC`,
      [id],
    ),
    activeInstruments(),
    query<{ id: number; name: string }>("SELECT id, name FROM users WHERE active=1 ORDER BY name"),
  ]);
  const closed = l.status === "enrolled" || l.status === "lost";
  const stamp = (at: string) => `${fmtDate(at.slice(0, 10))}, ${fmtTime(at.slice(11, 16))}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title={l.name}
        sub={
          <span className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${LEAD_STATUS_STYLE[l.status]}`}>{LEAD_STATUS_LABEL[l.status]}</span>
            {l.phone && <a href={`tel:${l.phone}`} className="text-indigo-600">{l.phone}</a>}
            {l.phone && <a href={`https://wa.me/${l.phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}`} target="_blank" rel="noreferrer" className="text-emerald-600">WhatsApp</a>}
            {l.email && <a href={`mailto:${l.email}`} className="text-indigo-600">{l.email}</a>}
            <span>· {LEAD_SOURCE_LABEL[l.source]} · added {stamp(l.created_at)} by <b>{l.added_by ?? "—"}</b></span>
          </span>
        }
      >
        <Link href="/enquiries" className={btnGhost}>← All enquiries</Link>
        {l.student_id ? (
          <Link href={`/students/${l.student_id}`} className={btn}>Open student →</Link>
        ) : l.status !== "lost" ? (
          <form action={convertLead}><input type="hidden" name="id" value={id} /><button className={btn}>Convert to student</button></form>
        ) : null}
      </PageHeader>
      <Flash msg={one(sp.msg)} err={one(sp.err)} />

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card title="Progress">
            <form action={updateLeadProgress} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={id} />
              <Field label="Status">
                <select name="status" defaultValue={l.status} className={input}>
                  {LEAD_STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_LABEL[s]}</option>)}
                </select>
              </Field>
              <Field label="Next follow-up">
                <input type="date" name="follow_up_on" defaultValue={l.follow_up_on ?? ""} min={closed ? undefined : today} className={input} />
              </Field>
              <Field label="Demo class date"><input type="date" name="demo_date" defaultValue={l.demo_date ?? ""} className={input} /></Field>
              <Field label="Demo time"><input type="time" name="demo_time" defaultValue={l.demo_time && l.demo_time !== "00:00" ? l.demo_time : ""} className={input} /></Field>
              <Field label="Reason (if lost)" className="sm:col-span-2"><input name="lost_reason" defaultValue={l.lost_reason ?? ""} placeholder="e.g. Fees too high, timing, joined elsewhere" className={input} /></Field>
              <Field label="Comment (optional)" className="sm:col-span-2"><textarea name="comment" rows={2} className={input} /></Field>
              <div className="flex justify-end sm:col-span-2"><button className={btn}>Update</button></div>
            </form>
          </Card>
          <Card title="Details">
            <LeadForm l={l} instruments={instruments} staff={staff} back={`/enquiries/${id}`} meId={me.id} today={today} />
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card title="Comments and history">
            <div id="comments" />
            <form action={addLeadComment} className="mb-4 space-y-2">
              <input type="hidden" name="id" value={id} />
              <textarea name="comment" rows={3} required placeholder="Add a comment…" className={input} />
              <div className="flex justify-end"><button className={btn}>Add comment</button></div>
            </form>
            {notes.length === 0 ? <p className="text-sm text-slate-500">No comments yet.</p> : (
              <ul className="space-y-3">
                {notes.map((n) => (
                  <li key={n.id} className={`rounded-lg p-3 text-sm ${n.is_system ? "bg-slate-50 text-slate-500" : "border border-slate-200 bg-white"}`}>
                    <div className="mb-1 text-xs text-slate-400"><b className="text-slate-600">{n.author ?? "System"}</b> · {stamp(n.at)}</div>
                    <div className="whitespace-pre-wrap">{n.body}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
