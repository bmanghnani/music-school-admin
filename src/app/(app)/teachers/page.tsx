import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { monthRange, todayIST } from "@/lib/dates";
import { Card, Empty, Flash, PageHeader, one, type SP } from "@/components/ui";
import { TeacherForm } from "@/components/teacher-form";

type T = { id: number; name: string; employment: string; phone: string | null; instruments: string | null; active: number; slots: number; taken: number };

export default async function TeachersPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const showInactive = one(sp.inactive) === "1";
  const today = todayIST();
  const { from, to } = monthRange(today.slice(0, 7));
  const rows = await query<T>(
    `SELECT t.id, t.name, t.employment, t.phone, t.instruments, t.active,
       (SELECT COUNT(*) FROM schedules s JOIN students st ON st.id=s.student_id WHERE s.teacher_id=t.id AND st.active=1 AND (s.end_date IS NULL OR s.end_date >= ?)) AS slots,
       (SELECT COUNT(*) FROM classes c WHERE c.actual_teacher_id=t.id AND c.status='taken' AND c.class_date BETWEEN ? AND ?) AS taken
     FROM teachers t WHERE t.active = ? ORDER BY t.name`,
    [today, from, to, showInactive ? 0 : 1],
  );
  return (
    <div>
      <PageHeader title="Teachers" sub={`${rows.length} ${showInactive ? "inactive" : "active"} teacher${rows.length === 1 ? "" : "s"}`}>
        <Link href={showInactive ? "/teachers" : "/teachers?inactive=1"} className="text-sm text-indigo-600">{showInactive ? "Show active" : "Show inactive"}</Link>
      </PageHeader>
      <Flash msg={one(sp.msg)} err={one(sp.err)} />
      <details className="mb-5" open={rows.length === 0 && !showInactive}>
        <summary className="cursor-pointer text-sm font-medium text-indigo-700">+ Add a teacher</summary>
        <Card className="mt-3"><TeacherForm back="/teachers" submit="Add teacher" /></Card>
      </details>
      {rows.length === 0 ? <Empty>No teachers yet.</Empty> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-2">Name</th><th className="px-4 py-2">Type</th><th className="px-4 py-2">Teaches</th><th className="px-4 py-2">Weekly slots</th><th className="px-4 py-2">Taken this month</th><th className="px-4 py-2">Phone</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2"><Link href={`/teachers/${r.id}`} className="font-medium text-indigo-700">{r.name}</Link></td>
                  <td className="px-4 py-2 text-slate-600">{r.employment === "full_time" ? "Full time" : "Part time"}</td>
                  <td className="px-4 py-2 text-slate-600">{r.instruments ?? "—"}</td>
                  <td className="px-4 py-2">{Number(r.slots)}</td>
                  <td className="px-4 py-2">{Number(r.taken)}</td>
                  <td className="px-4 py-2 text-slate-600">{r.phone ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
