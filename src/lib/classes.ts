import "server-only";
import { execute } from "./db";
import { addDays, weekdayOf } from "./dates";

/**
 * Make sure a class row exists for every active weekly slot on each day in [from, to].
 * Rows are created lazily when a date range is viewed, so no background job is needed.
 * Existing rows (already marked, or deliberately removed) are never touched.
 */
export async function ensureClasses(from: string, to: string) {
  let d = from;
  let guard = 0;
  while (d <= to && guard++ < 62) {
    await execute(
      `INSERT IGNORE INTO classes (schedule_id, student_id, instrument_id, scheduled_teacher_id, class_date, start_time, duration_min)
       SELECT s.id, s.student_id, s.instrument_id, s.teacher_id, ?, s.start_time, s.duration_min
       FROM schedules s JOIN students st ON st.id = s.student_id
       WHERE s.weekday = ? AND s.start_date <= ? AND (s.end_date IS NULL OR s.end_date >= ?) AND st.active = 1`,
      [d, weekdayOf(d), d, d],
    );
    d = addDays(d, 1);
  }
}
