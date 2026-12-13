import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { fmtDate, fmtMonth, monthRange, todayIST } from "@/lib/dates";
import { activeInstruments } from "@/lib/lookups";
import { LEAD_SOURCE_LABEL, LEAD_STATUSES, LEAD_STATUS_LABEL, LEAD_STATUS_STYLE } from "@/lib/leads";
import { Card, Empty, Flash, PageHeader, btnGhost, input, one, type SP } from "@/components/ui";
import { LeadForm } from "@/components/lead-form";

type L = {
  id: number; name: string; phone: string | null; instruments: string | null; source: string; status: string;
  follow_up_on: string | null; owner: string | null; added_by: string | null; created_at: string; last_note: string | null;
};

export default async function EnquiriesPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const today = todayIST();
  const view = one(sp.view) ?? "open";
  const q = (one(sp.q) ?? "").trim();
  const mine = one(sp.mine) === "1";

  const where: string[] = [];
  const params: (string | number)[] = [];
  if (view === "due") { where.push("l.follow_up_on <= ? AND l.status NOT IN ('enrolled','lost')"); params.push(today); }
  else if (view === "open") where.push("l.status NOT IN ('enrolled','lost')");
  else if ((LEAD_STATUSES as readonly string[]).includes(view)) { where.push("l.status = ?"); params.push(view); }
  if (q) { where.push("(l.name LIKE ? OR l.phone LIKE ? OR l.email LIKE ? OR l.guardian_name LIKE ?)"); params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`); }
  if (mine) { where.push("l.owner_id = ?"); params.push(me.id); }

  const { from, to } = monthRange(today.slice(0, 7));
  const [rows, counts, instruments, staff, bySource, demoStats] = await Promise.all([
    query<L>(
      `SELECT l.id, l.name, l.phone, l.instruments, l.source, l.status, l.follow_up_on, o.name AS owner, c.name AS added_by,
              DATE_FORMAT(l.created_at, '%Y-%m-%d') AS created_at,
              (SELECT n.body FROM lead_notes n WHERE n.lead_id = l.id AND n.is_system = 0 ORDER BY n.id DESC LIMIT 1) AS last_note
       FROM leads l LEFT JOIN users o ON o.id = l.owner_id LEFT JOIN users c ON c.id = l.created_by
       ${where.length ? "WHERE " + where.join(" AND ") : ""}
       ORDER BY (l.follow_up_on IS NULL), l.follow_up_on, l.created_at DESC LIMIT 500`,
      params,
    ),
    query<{ status: string; n: number; due: number }>(
      "SELECT status, COUNT(*) AS n, SUM(follow_up_on <= ? AND status NOT IN ('enrolled','lost')) AS due FROM leads GROUP BY status", [today]),
    activeInstruments(),
    query<{ id: number; name: string }>("SELECT id, name FROM users WHERE active=1 ORDER BY name"),
    query<{ source: string; total: number; enrolled: number }>(
      `SELECT source, COUNT(*) AS total, SUM(status='enrolled') AS enrolled FROM leads
       WHERE DATE(created_at) BETWEEN ? AND ? GROUP BY source ORDER BY total DESC`, [from, to]),
    query<{ teacher: string; demos: number; no_show: number; enrolled: number }>(
      `SELECT t.name AS teacher, SUM(l.demo_outcome='attended') AS demos, SUM(l.demo_outcome='no_show') AS no_show,
              SUM(l.demo_outcome='attended' AND l.status='enrolled') AS enrolled
       FROM leads l JOIN teachers t ON t.id = l.demo_teacher_id
       WHERE DATE(l.demo_at) BETWEEN ? AND ? AND l.demo_outcome IS NOT NULL GROUP BY t.id, t.name ORDER BY demos DESC`, [from, to]),
  ]);
  const c = new Map(counts.map((r) => [r.status, Number(r.n)]));
  const open = ["new", "contacted", "demo_scheduled", "demo_done"].reduce((a, s) => a + (c.get(s) ?? 0), 0);
  const due = counts.reduce((a, r) => a + Number(r.due ?? 0), 0);
  const link = (v: string) => `/enquiries?view=${v}${q ? `&q=${encodeURIComponent(q)}` : ""}${mine ? "&mine=1" : ""}`;
  const tab = (v: string, label: string, n: number, warn = false) => (
    <Link key={v} href={link(v)} className={`rounded-lg px-3 py-1.5 text-sm ${view === v ? "bg-indigo-600 text-white" : warn && n ? "bg-red-50 text-red-700 ring-1 ring-red-200" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
      {label} <span className="opacity-70">{n}</span>
    </Link>
  );
  const totalMonth = bySource.reduce((a, r) => a + Number(r.total), 0);
  const enrolledMonth = bySource.reduce((a, r) => a + Number(r.enrolled), 0);

  return (
    <div className="space-y-5">
      <PageHeader title="Enquiries" sub="Leads from calls, walk-ins and online, from first contact to enrolment" />
      <Flash msg={one(sp.msg)} err={one(sp.err)} />

      <details open={one(sp.add) === "1" || !!one(sp.err)}>
        <summary className="cursor-pointer text-sm font-medium text-indigo-700">+ Add an enquiry</summary>
        <Card className="mt-3"><LeadForm instruments={instruments} staff={staff} back="/enquiries?add=1" meId={me.id} today={today} /></Card>
      </details>

      <div className="flex flex-wrap items-center gap-2">
        {tab("due", "Follow-up due", due, true)}
        {tab("open", "All open", open)}
        {LEAD_STATUSES.map((s) => tab(s, LEAD_STATUS_LABEL[s], c.get(s) ?? 0))}
        {tab("all", "All", [...c.values()].reduce((a, b) => a + b, 0))}
      </div>
      <form className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="view" value={view} />
        <input name="q" defaultValue={q} placeholder="Search name, phone, email" className={`${input} max-w-xs`} />
        <label className="flex items-center gap-1.5 text-sm text-slate-600"><input type="checkbox" name="mine" value="1" defaultChecked={mine} /> Only mine</label>
        <button className={btnGhost}>Search</button>
      </form>

      {rows.length === 0 ? <Empty>No enquiries here.</Empty> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-2">Name</th><th className="px-4 py-2">Interested in</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Follow up</th><th className="px-4 py-2">Handled by</th><th className="px-4 py-2">Added</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const overdue = r.follow_up_on && r.follow_up_on <= today && r.status !== "enrolled" && r.status !== "lost";
                return (
                  <tr key={r.id} className="align-top hover:bg-slate-50">
                    <td className="px-4 py-2">
                      <Link href={`/enquiries/${r.id}`} className="font-medium text-indigo-700">{r.name}</Link>
                      <div className="text-xs text-slate-400">{r.phone ?? ""}{r.last_note && <span className="block max-w-xs truncate text-slate-500">“{r.last_note}”</span>}</div>
                    </td>
                    <td className="px-4 py-2">{r.instruments ?? "—"}<div className="text-xs text-slate-400">{LEAD_SOURCE_LABEL[r.source]}</div></td>
                    <td className="px-4 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${LEAD_STATUS_STYLE[r.status]}`}>{LEAD_STATUS_LABEL[r.status]}</span></td>
                    <td className={`px-4 py-2 ${overdue ? "font-medium text-red-700" : "text-slate-600"}`}>{r.follow_up_on ? (r.follow_up_on === today ? "Today" : fmtDate(r.follow_up_on)) : "—"}</td>
                    <td className="px-4 py-2 text-slate-600">{r.owner ?? "—"}</td>
                    <td className="px-4 py-2 text-slate-600">{fmtDate(r.created_at)}<div className="text-xs text-slate-400">by {r.added_by ?? "—"}</div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Card title={`${fmtMonth(today.slice(0, 7))}: ${totalMonth} enquiries, ${enrolledMonth} enrolled`}>
        {bySource.length === 0 ? <p className="text-sm text-slate-500">No enquiries this month yet.</p> : (
          <table className="text-sm">
            <thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-1 pr-8">Source</th><th className="py-1 pr-8 text-right">Enquiries</th><th className="py-1 pr-8 text-right">Enrolled</th><th className="py-1 text-right">Conversion</th></tr></thead>
            <tbody>
              {bySource.map((r) => (
                <tr key={r.source}>
                  <td className="py-1 pr-8">{LEAD_SOURCE_LABEL[r.source]}</td>
                  <td className="py-1 pr-8 text-right">{Number(r.total)}</td>
                  <td className="py-1 pr-8 text-right">{Number(r.enrolled)}</td>
                  <td className="py-1 text-right">{Math.round((Number(r.enrolled) / Number(r.total)) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <h3 className="mb-2 mt-5 text-sm font-semibold text-slate-700">Demo classes by teacher</h3>
        {demoStats.length === 0 ? <p className="text-sm text-slate-500">No demo feedback recorded this month yet.</p> : (
          <table className="text-sm">
            <thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-1 pr-8">Teacher</th><th className="py-1 pr-8 text-right">Demos taken</th><th className="py-1 pr-8 text-right">No-shows</th><th className="py-1 pr-8 text-right">Joined</th><th className="py-1 text-right">Conversion</th></tr></thead>
            <tbody>
              {demoStats.map((r) => (
                <tr key={r.teacher}>
                  <td className="py-1 pr-8">{r.teacher}</td>
                  <td className="py-1 pr-8 text-right">{Number(r.demos)}</td>
                  <td className="py-1 pr-8 text-right">{Number(r.no_show)}</td>
                  <td className="py-1 pr-8 text-right">{Number(r.enrolled)}</td>
                  <td className="py-1 text-right">{Number(r.demos) ? `${Math.round((Number(r.enrolled) / Number(r.demos)) * 100)}%` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
