import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { monthRange, todayIST } from "@/lib/dates";
import { setTeacherActive } from "@/app/actions";
import { Avatar, Card, Empty, Flash, PageHeader, Pill, btn, one, tableWrap, type SP } from "@/components/ui";
import { TeacherForm } from "@/components/teacher-form";
import { PencilIcon, PlusIcon, PowerIcon, iconBtnBlue, iconBtnGrey } from "@/components/icons";

type T = { id: number; name: string; employment: string; phone: string | null; instruments: string | null; active: number; students: number; slots: number; taken: number };

export default async function TeachersPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const adding = one(sp.add) === "1";
  const today = todayIST();
  const { from, to } = monthRange(today.slice(0, 7));
  const rows = await query<T>(
    `SELECT t.id, t.name, t.employment, t.phone, t.instruments, t.active,
       (SELECT COUNT(DISTINCT s.student_id) FROM schedules s JOIN students st ON st.id=s.student_id WHERE s.teacher_id=t.id AND st.active=1 AND (s.end_date IS NULL OR s.end_date >= ?)) AS students,
       (SELECT COUNT(*) FROM schedules s JOIN students st ON st.id=s.student_id WHERE s.teacher_id=t.id AND st.active=1 AND (s.end_date IS NULL OR s.end_date >= ?)) AS slots,
       (SELECT COUNT(*) FROM classes c WHERE c.actual_teacher_id=t.id AND c.status='taken' AND c.class_date BETWEEN ? AND ?) AS taken
     FROM teachers t ORDER BY t.active DESC, t.name`,
    [today, today, from, to],
  );
  const active = rows.filter((r) => r.active).length;

  return (
    <div>
      <PageHeader title="Teaching staff" sub={`${active} active · ${rows.length - active} inactive`}>
        <Link href={adding ? "/teachers" : "/teachers?add=1"} className={btn}><PlusIcon /> Add teacher</Link>
      </PageHeader>
      <Flash msg={one(sp.msg)} err={one(sp.err)} />
      {(adding || rows.length === 0) && (
        <Card title="New teacher" className="mb-6"><TeacherForm back="/teachers" submit="Add teacher" /></Card>
      )}
      {rows.length === 0 ? <Empty>No teachers yet.</Empty> : (
        <div className={tableWrap}>
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-cream text-left text-slate-500">
              <tr>
                <th className="px-4 py-3">Teacher</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Students</th><th className="px-4 py-3">Taken this month</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className={r.active ? "hover:bg-slate-50/60" : "bg-slate-50/40 text-slate-500"}>
                  <td className="px-4 py-3">
                    <Link href={`/teachers/${r.id}`} className="flex items-center gap-3">
                      <Avatar name={r.name} tone={r.active ? "sky" : "ink"} />
                      <span>
                        <span className="block font-semibold text-ink">{r.name}</span>
                        <span className="block text-xs text-slate-400">{r.phone ?? "—"}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{r.instruments ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{r.employment === "full_time" ? "Full time" : "Part time"}</td>
                  <td className="px-4 py-3 font-semibold">{Number(r.students)}<span className="ml-1 text-xs font-normal text-slate-400">({Number(r.slots)} slots)</span></td>
                  <td className="px-4 py-3 font-semibold">{Number(r.taken)}</td>
                  <td className="px-4 py-3">{r.active ? <Pill>Active</Pill> : <Pill tone="grey">Inactive</Pill>}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      <form action={setTeacherActive}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="active" value={r.active ? "0" : "1"} />
                        <input type="hidden" name="back" value="/teachers" />
                        <button title={r.active ? "Mark inactive" : "Re-activate"} className={iconBtnGrey}><PowerIcon /></button>
                      </form>
                      <Link href={`/teachers/${r.id}`} title="Edit" className={iconBtnBlue}><PencilIcon /></Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
