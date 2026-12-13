import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { fmtDate, fmtMonth } from "@/lib/dates";
import { rupees } from "@/lib/fees";
import { deletePayment } from "@/app/actions";
import { PrintButton } from "@/components/print-button";

type P = { id: number; student_id: number; student: string; phone: string | null; guardian_name: string | null; month: string; amount: number; paid_on: string; mode: string; reference: string | null; notes: string | null; recorded_by: string | null };

async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const id = Number((await params).id);
  const p = await queryOne<P>(
    `SELECT f.id, f.student_id, s.name AS student, s.phone, s.guardian_name, f.month, f.amount, f.paid_on, f.mode, f.reference, f.notes, u.name AS recorded_by
     FROM fee_payments f JOIN students s ON s.id=f.student_id LEFT JOIN users u ON u.id=f.recorded_by WHERE f.id=?`,
    [id],
  );
  if (!p) notFound();
  const school = process.env.SCHOOL_NAME || "Music School";
  return (
    <div className="mx-auto max-w-lg p-6">
      <div className="rounded-xl border border-slate-300 bg-white p-6 print:border-0">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-semibold">{school}</h1>
            <p className="text-sm text-slate-500">Fee receipt</p>
          </div>
          <div className="text-right text-sm">
            <div>Receipt #{p.id}</div>
            <div className="text-slate-500">{fmtDate(p.paid_on)}</div>
          </div>
        </div>
        <table className="mt-6 w-full text-sm">
          <tbody className="divide-y divide-slate-100">
            <tr><td className="py-2 text-slate-500">Student</td><td className="py-2 text-right font-medium">{p.student}</td></tr>
            {p.guardian_name && <tr><td className="py-2 text-slate-500">Parent</td><td className="py-2 text-right">{p.guardian_name}</td></tr>}
            <tr><td className="py-2 text-slate-500">Fee for</td><td className="py-2 text-right">{fmtMonth(p.month)}</td></tr>
            <tr><td className="py-2 text-slate-500">Mode</td><td className="py-2 text-right">{p.mode.toUpperCase()}{p.reference && ` · ${p.reference}`}</td></tr>
            <tr><td className="py-2 text-slate-500">Amount received</td><td className="py-2 text-right text-lg font-semibold">{rupees(p.amount)}</td></tr>
          </tbody>
        </table>
        {p.recorded_by && <p className="mt-4 text-xs text-slate-400">Recorded by {p.recorded_by}</p>}
      </div>
      <div className="mt-4 flex items-center gap-3 print:hidden">
        <PrintButton />
        <a href={`/students/${p.student_id}`} className="text-sm text-indigo-600">← Back to student</a>
        {me.role === "admin" && (
          <form action={deletePayment} className="ml-auto">
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="back" value={`/students/${p.student_id}`} />
            <button className="text-xs text-red-600">Delete this payment</button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Receipt params={params} />
    </Suspense>
  );
}
