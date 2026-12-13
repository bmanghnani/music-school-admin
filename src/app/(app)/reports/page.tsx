import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { addMonths, fmtDate, fmtMonth, fmtTime, isMonth, todayIST } from "@/lib/dates";
import { monthlyTeacherReport, teacherClasses } from "@/lib/report";
import { Card, Empty, PageHeader, StatusBadge, btnGhost, input, one, type SP } from "@/components/ui";

export default async function ReportsPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const month = isMonth(one(sp.month)) ? one(sp.month)! : todayIST().slice(0, 7);
  const teacherId = Number(one(sp.teacher)) || 0;
  const rows = await monthlyTeacherReport(month);
  const tot = rows.reduce((a, r) => ({ taken: a.taken + r.taken, minutes: a.minutes + r.minutes, absent: a.absent + r.student_absent, cancelled: a.cancelled + r.cancelled, pending: a.pending + r.pending }), { taken: 0, minutes: 0, absent: 0, cancelled: 0, pending: 0 });
  const selected = rows.find((r) => r.id === teacherId);
  const detail = selected ? await teacherClasses(month, teacherId) : [];
  const tq = teacherId ? `&teacher=${teacherId}` : "";

  return (
    <div className="space-y-5">
      <PageHeader title="Monthly teacher report" sub={fmtMonth(month)}>
        <Link href={`/reports?month=${addMonths(month, -1)}${tq}`} className={btnGhost}>← Prev</Link>
        <Link href={`/reports?month=${addMonths(month, 1)}${tq}`} className={btnGhost}>Next →</Link>
        <form className="flex gap-2">
          <input type="month" name="month" defaultValue={month} className={input} />
          {teacherId ? <input type="hidden" name="teacher" value={teacherId} /> : null}
          <button className={btnGhost}>Go</button>
        </form>
        <a href={`/export/report?month=${month}`} className={btnGhost}>Download CSV</a>
      </PageHeader>

      {tot.pending > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {tot.pending} past class{tot.pending > 1 ? "es are" : " is"} still not marked this month. Counts below only include classes marked <b>Taken</b>.
        </div>
      )}

      {rows.length === 0 ? <Empty>No teachers yet.</Empty> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Teacher</th>
                <th className="px-4 py-2 text-right">Classes taken</th>
                <th className="px-4 py-2 text-right">Of which as substitute</th>
                <th className="px-4 py-2 text-right">Hours</th>
                <th className="px-4 py-2 text-right">Student absent</th>
                <th className="px-4 py-2 text-right">Cancelled</th>
                <th className="px-4 py-2 text-right">Not marked</th>
                <th className="border-l border-slate-200 px-4 py-2 text-right">Days present</th>
                <th className="px-4 py-2 text-right">Half days</th>
                <th className="px-4 py-2 text-right">Leave</th>
                <th className="px-4 py-2 text-right">Absent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className={r.id === teacherId ? "bg-indigo-50" : "hover:bg-slate-50"}>
                  <td className="px-4 py-2"><Link href={`/reports?month=${month}&teacher=${r.id}`} className="font-medium text-indigo-700">{r.name}</Link><div className="text-xs text-slate-400">{r.employment === "full_time" ? "Full time" : "Part time"}</div></td>
                  <td className="px-4 py-2 text-right text-base font-semibold">{r.taken}</td>
                  <td className="px-4 py-2 text-right">{r.covered || "—"}</td>
                  <td className="px-4 py-2 text-right">{(r.minutes / 60).toFixed(1)}</td>
                  <td className="px-4 py-2 text-right">{r.student_absent || "—"}</td>
                  <td className="px-4 py-2 text-right">{r.cancelled || "—"}</td>
                  <td className={`px-4 py-2 text-right ${r.pending ? "text-amber-700" : ""}`}>{r.pending || "—"}</td>
                  <td className="border-l border-slate-200 px-4 py-2 text-right">{r.present || "—"}</td>
                  <td className="px-4 py-2 text-right">{r.half_day || "—"}</td>
                  <td className="px-4 py-2 text-right">{r.leave || "—"}</td>
                  <td className="px-4 py-2 text-right">{r.absent || "—"}</td>
                </tr>
              ))}
              <tr className="bg-slate-50 font-semibold">
                <td className="px-4 py-2">Total</td>
                <td className="px-4 py-2 text-right">{tot.taken}</td>
                <td className="px-4 py-2" />
                <td className="px-4 py-2 text-right">{(tot.minutes / 60).toFixed(1)}</td>
                <td className="px-4 py-2 text-right">{tot.absent}</td>
                <td className="px-4 py-2 text-right">{tot.cancelled}</td>
                <td className="px-4 py-2 text-right">{tot.pending}</td>
                <td className="border-l border-slate-200 px-4 py-2" colSpan={4} />
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <Card title={`${selected.name} · ${fmtMonth(month)} · ${selected.taken} taken`}>
          {detail.length === 0 ? <p className="text-sm text-slate-500">No classes this month.</p> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {detail.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                  <span>
                    {fmtDate(c.class_date)} · {fmtTime(c.start_time)} · {c.student} · {c.instrument} · {c.duration_min} min
                    {Number(c.covered) === 1 && c.status === "taken" && <span className="text-amber-700"> · covering for {c.scheduled_teacher}</span>}
                  </span>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
