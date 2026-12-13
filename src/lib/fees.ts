import "server-only";
import { query } from "./db";
import { monthRange } from "./dates";

export type FeeRow = {
  id: number;
  name: string;
  phone: string | null;
  active: number;
  fee_type: "monthly" | "per_class";
  monthly_fee: number | null;
  class_fee: number | null;
  suggested: number;
  instruments: string | null;
  slots: number;
  taken: number;
  per_class_due: number;
  paid: number;
  due: number;
  balance: number;
  basis: string;
};

/**
 * Fee due for a month depends on the student's fee type:
 * - monthly: the student's own monthly fee if set, otherwise the instrument default for each
 *   weekly slot they have that month (1 slot a week = ~4 classes).
 * - per class: classes marked Taken that month x the per-class rate (student's own rate, else the
 *   instrument's per-class fee, else the instrument monthly default / 4).
 */
export async function feesForMonth(month: string, studentId?: number): Promise<FeeRow[]> {
  const { from, to } = monthRange(month);
  const rows = await query<Omit<FeeRow, "due" | "balance" | "basis">>(
    `SELECT s.id, s.name, s.phone, s.active, s.fee_type, s.monthly_fee, s.class_fee,
            COALESCE(sl.suggested, 0) AS suggested, COALESCE(sl.instruments, tk.instruments) AS instruments, COALESCE(sl.slots, 0) AS slots,
            COALESCE(tk.taken, 0) AS taken, COALESCE(tk.per_class_due, 0) AS per_class_due,
            COALESCE(p.paid, 0) AS paid
     FROM students s
     LEFT JOIN (
       SELECT sc.student_id, SUM(COALESCE(i.default_fee, 0)) AS suggested, COUNT(*) AS slots,
              GROUP_CONCAT(DISTINCT i.name ORDER BY i.name SEPARATOR ', ') AS instruments
       FROM schedules sc JOIN instruments i ON i.id = sc.instrument_id
       WHERE sc.start_date <= ? AND (sc.end_date IS NULL OR sc.end_date >= ?)
       GROUP BY sc.student_id
     ) sl ON sl.student_id = s.id
     LEFT JOIN (
       SELECT c.student_id, COUNT(*) AS taken,
              SUM(COALESCE(st.class_fee, i.class_fee, ROUND(i.default_fee / 4), 0)) AS per_class_due,
              GROUP_CONCAT(DISTINCT i.name ORDER BY i.name SEPARATOR ', ') AS instruments
       FROM classes c JOIN instruments i ON i.id = c.instrument_id JOIN students st ON st.id = c.student_id
       WHERE c.status = 'taken' AND c.class_date BETWEEN ? AND ?
       GROUP BY c.student_id
     ) tk ON tk.student_id = s.id
     LEFT JOIN (SELECT student_id, SUM(amount) AS paid FROM fee_payments WHERE month = ? GROUP BY student_id) p ON p.student_id = s.id
     WHERE (sl.student_id IS NOT NULL OR tk.student_id IS NOT NULL OR p.student_id IS NOT NULL OR (s.active = 1 AND s.monthly_fee IS NOT NULL AND s.fee_type = 'monthly'))
       ${studentId ? "AND s.id = ?" : ""}
     ORDER BY s.name`,
    studentId ? [to, from, from, to, month, studentId] : [to, from, from, to, month],
  );
  return rows.map((r) => {
    const paid = Number(r.paid);
    const taken = Number(r.taken);
    const perClass = r.fee_type === "per_class";
    const due = perClass ? Number(r.per_class_due) : r.monthly_fee != null ? Number(r.monthly_fee) : Number(r.suggested);
    const basis = perClass
      ? `${taken} class${taken === 1 ? "" : "es"} taken${r.class_fee != null ? ` × ${rupees(Number(r.class_fee))}` : ""}`
      : r.monthly_fee != null ? "monthly" : "monthly (default)";
    return {
      ...r,
      paid, taken, due, basis,
      per_class_due: Number(r.per_class_due),
      suggested: Number(r.suggested),
      slots: Number(r.slots),
      balance: Math.max(due - paid, 0),
    };
  });
}

export const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
