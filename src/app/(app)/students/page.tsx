import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { todayIST } from "@/lib/dates";
import { activeInstruments, activeTeachers } from "@/lib/lookups";
import { Avatar, Card, Empty, Flash, PageHeader, btnGhost, input, one, tableWrap, type SP } from "@/components/ui";
import { StudentForm } from "@/components/student-form";

type S = { id: number; name: string; phone: string | null; guardian_name: string | null; active: number; instruments: string | null; teachers: string | null; slots: number };

export default async function StudentsPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const q = (one(sp.q) ?? "").trim();
  const showInactive = one(sp.inactive) === "1";
  const today = todayIST();
  const where = [showInactive ? "s.active = 0" : "s.active = 1"];
  const params: string[] = [today];
  if (q) { where.push("(s.name LIKE ? OR s.phone LIKE ? OR s.guardian_name LIKE ?)"); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const [teachers, instruments] = await Promise.all([activeTeachers(), activeInstruments()]);
  const rows = await query<S>(
    `SELECT s.id, s.name, s.phone, s.guardian_name, s.active,
            GROUP_CONCAT(DISTINCT i.name ORDER BY i.name SEPARATOR ', ') AS instruments,
            GROUP_CONCAT(DISTINCT t.name ORDER BY t.name SEPARATOR ', ') AS teachers,
            COUNT(sc.id) AS slots
     FROM students s
     LEFT JOIN schedules sc ON sc.student_id = s.id AND (sc.end_date IS NULL OR sc.end_date >= ?)
     LEFT JOIN instruments i ON i.id = sc.instrument_id
     LEFT JOIN teachers t ON t.id = sc.teacher_id
     WHERE ${where.join(" AND ")}
     GROUP BY s.id ORDER BY s.name LIMIT 1000`,
    params,
  );

  return (
    <div>
      <PageHeader title="Students" sub={`${rows.length} ${showInactive ? "inactive" : "active"} student${rows.length === 1 ? "" : "s"}${q ? ` matching "${q}"` : ""}`} />
      <Flash msg={one(sp.msg)} err={one(sp.err)} />
      <details className="mb-5">
        <summary className="cursor-pointer text-sm font-medium text-indigo-700">+ Add a student</summary>
        <Card className="mt-3"><StudentForm back="/students" submit="Add student" assign={{ teachers, instruments, today }} /></Card>
      </details>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search name, phone or parent" className={`${input} max-w-xs`} />
        {showInactive && <input type="hidden" name="inactive" value="1" />}
        <button className={btnGhost}>Search</button>
        <Link href={showInactive ? "/students" : "/students?inactive=1"} className="self-center text-sm text-indigo-600">
          {showInactive ? "Show active" : "Show inactive"}
        </Link>
      </form>
      {rows.length === 0 ? (
        <Empty>No students found.</Empty>
      ) : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-cream text-left text-slate-500">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Instrument(s)</th><th className="px-4 py-3">Teacher(s)</th><th className="px-4 py-3">Weekly classes</th><th className="px-4 py-3">Phone</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3"><Link href={`/students/${r.id}`} className="flex items-center gap-3"><Avatar name={r.name} tone="ember" /><span><span className="block font-semibold text-ink">{r.name}</span>{r.guardian_name && <span className="block text-xs text-slate-400">{r.guardian_name}</span>}</span></Link></td>
                  <td className="px-4 py-3">{r.instruments ?? <Link href={`/students/${r.id}#add-class`} className="font-medium text-amber-700 hover:underline">No class yet · Assign teacher →</Link>}</td>
                  <td className="px-4 py-3 text-slate-600">{r.teachers ?? "—"}</td>
                  <td className="px-4 py-3">{Number(r.slots)}</td>
                  <td className="px-4 py-3 text-slate-600">{r.phone ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
