import "server-only";
import { query } from "./db";
import { monthRange } from "./dates";

export type FeeRow = {
  id: number;
  name: string;
  phone: string | null;
  active: number;
  monthly_fee: number | null;
  suggested: number;
  instruments: string | null;
  slots: number;
  paid: number;
  due: number;
  balance: number;
};

/**
 * Fee due for a month = the student's own monthly fee if set, otherwise the sum of the
 * instrument default fee for each weekly slot they have that month (1 slot a week = ~4 classes).
 */
export async function feesForMonth(month: string, studentId?: number): Promise<FeeRow[]> {
  const { from, to } = monthRange(month);
  const rows = await query<Omit<FeeRow, "due" | "balance">>(
    `SELECT s.id, s.name, s.phone, s.active, s.monthly_fee,
            COALESCE(sl.suggested, 0) AS suggested, sl.instruments, COALESCE(sl.slots, 0) AS slots,
            COALESCE(p.paid, 0) AS paid
     FROM students s
     LEFT JOIN (
       SELECT sc.student_id, SUM(COALESCE(i.default_fee, 0)) AS suggested, COUNT(*) AS slots,
              GROUP_CONCAT(DISTINCT i.name ORDER BY i.name SEPARATOR ', ') AS instruments
       FROM schedules sc JOIN instruments i ON i.id = sc.instrument_id
       WHERE sc.start_date <= ? AND (sc.end_date IS NULL OR sc.end_date >= ?)
       GROUP BY sc.student_id
     ) sl ON sl.student_id = s.id
     LEFT JOIN (SELECT student_id, SUM(amount) AS paid FROM fee_payments WHERE month = ? GROUP BY student_id) p ON p.student_id = s.id
     WHERE (sl.student_id IS NOT NULL OR p.student_id IS NOT NULL OR (s.active = 1 AND s.monthly_fee IS NOT NULL))
       ${studentId ? "AND s.id = ?" : ""}
     ORDER BY s.name`,
    studentId ? [to, from, month, studentId] : [to, from, month],
  );
  return rows.map((r) => {
    const paid = Number(r.paid);
    const due = r.monthly_fee != null ? Number(r.monthly_fee) : Number(r.suggested);
    return { ...r, paid, suggested: Number(r.suggested), slots: Number(r.slots), due, balance: Math.max(due - paid, 0) };
  });
}

export const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
