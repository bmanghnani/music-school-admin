import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { addMonths, fmtMonth, isMonth, todayIST } from "@/lib/dates";
import { feesForMonth, rupees } from "@/lib/fees";
import { recordPayment } from "@/app/actions";
import { Empty, Flash, PageHeader, btnGhost, input, one, type SP } from "@/components/ui";

export default async function FeesPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const today = todayIST();
  const month = isMonth(one(sp.month)) ? one(sp.month)! : today.slice(0, 7);
  const view = one(sp.view) ?? "pending";
  const q = (one(sp.q) ?? "").trim().toLowerCase();
  const all = await feesForMonth(month);
  const expected = all.reduce((a, r) => a + r.due, 0);
  const collected = all.reduce((a, r) => a + r.paid, 0);
  const pendingRows = all.filter((r) => r.balance > 0);
  const pendingAmt = pendingRows.reduce((a, r) => a + r.balance, 0);
  let rows = view === "paid" ? all.filter((r) => r.balance === 0 && r.due > 0) : view === "all" ? all : pendingRows;
  if (q) rows = rows.filter((r) => r.name.toLowerCase().includes(q) || (r.phone ?? "").includes(q));
  const base = `/fees?month=${month}`;
  const here = `${base}&view=${view}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const tab = (v: string, label: string, n: number) => (
    <Link href={`${base}&view=${v}${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`rounded-lg px-3 py-1.5 text-sm ${view === v ? "bg-indigo-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
      {label} <span className="opacity-70">{n}</span>
    </Link>
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Fees" sub={fmtMonth(month)}>
        <Link href={`/fees?month=${addMonths(month, -1)}&view=${view}`} className={btnGhost}>← Prev</Link>
        <Link href={`/fees?month=${addMonths(month, 1)}&view=${view}`} className={btnGhost}>Next →</Link>
        <form className="flex gap-2"><input type="month" name="month" defaultValue={month} className={input} /><input type="hidden" name="view" value={view} /><button className={btnGhost}>Go</button></form>
      </PageHeader>
      <Flash msg={one(sp.msg)} err={one(sp.err)} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Expected this month" value={rupees(expected)} />
        <Stat label="Collected" value={rupees(collected)} cls="text-emerald-700" />
        <Stat label={`Pending · ${pendingRows.length} students`} value={rupees(pendingAmt)} cls="text-red-700" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {tab("pending", "Pending", pendingRows.length)}
        {tab("paid", "Paid", all.filter((r) => r.balance === 0 && r.due > 0).length)}
        {tab("all", "All", all.length)}
        <form className="ml-auto flex gap-2">
          <input type="hidden" name="month" value={month} /><input type="hidden" name="view" value={view} />
          <input name="q" defaultValue={q} placeholder="Search student" className={input} />
          <button className={btnGhost}>Search</button>
        </form>
      </div>

      {rows.length === 0 ? <Empty>{view === "pending" ? "Nothing pending for this month 🎉" : "No students here."}</Empty> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-2">Student</th><th className="px-4 py-2 text-right">Fee</th><th className="px-4 py-2 text-right">Paid</th><th className="px-4 py-2 text-right">Balance</th><th className="px-4 py-2">Record payment (amount · mode · payment date · ref)</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-2">
                    <Link href={`/students/${r.id}`} className="font-medium text-indigo-700">{r.name}</Link>
                    <div className="text-xs text-slate-400">{r.instruments ?? "no weekly class"}{r.slots > 1 && ` · ${r.slots} slots/week`}{r.phone && ` · ${r.phone}`}</div>
                  </td>
                  <td className="px-4 py-2 text-right">{rupees(r.due)}<div className="text-xs text-slate-400">{r.basis}</div></td>
                  <td className="px-4 py-2 text-right">{r.paid ? rupees(r.paid) : "—"}</td>
                  <td className={`px-4 py-2 text-right font-semibold ${r.balance ? "text-red-700" : "text-emerald-700"}`}>{r.balance ? rupees(r.balance) : "Paid"}</td>
                  <td className="px-4 py-2">
                    <form action={recordPayment} className="flex flex-wrap items-center gap-1">
                      <input type="hidden" name="student_id" value={r.id} />
                      <input type="hidden" name="month" value={month} />
                      <input type="hidden" name="back" value={here} />
                      <input name="amount" required inputMode="numeric" defaultValue={r.balance || ""} placeholder="₹ amount" title="Amount received" className="w-20 rounded-md border border-slate-300 px-2 py-1 text-xs" />
                      <select name="mode" className="rounded-md border border-slate-300 px-1 py-1 text-xs">
                        <option value="upi">UPI</option><option value="cash">Cash</option><option value="card">Card</option><option value="bank">Bank</option><option value="other">Other</option>
                      </select>
                      <input type="date" name="paid_on" required defaultValue={today} max={today} title="Payment date" className="rounded-md border border-slate-300 px-1 py-1 text-xs" />
                      <input name="reference" placeholder="Ref (optional)" className="w-24 rounded-md border border-slate-300 px-2 py-1 text-xs" />
                      <button className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700">Record</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-slate-500">Monthly students: their own monthly fee if set, otherwise the instrument default (Settings) for each weekly slot. Per-class students: classes marked Taken this month × their per-class rate (or the instrument&apos;s per-class fee). Receipts are on each student&apos;s page.</p>
    </div>
  );
}

function Stat({ label, value, cls = "" }: { label: string; value: string; cls?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-semibold ${cls}`}>{value}</div>
    </div>
  );
}
