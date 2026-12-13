import "server-only";
import { query } from "./db";
import { ensureClasses } from "./classes";
import { monthRange, todayIST } from "./dates";

export type TeacherStat = { id: number; name: string; employment: string; present: number; half_day: number; leave: number; absent: number; taken: number; covered: number; minutes: number; student_absent: number; cancelled: number; pending: number };

export async function monthlyTeacherReport(month: string) {
  const { from, to } = monthRange(month);
  const today = todayIST();
  const upto = to < today ? to : today;
  if (from <= upto) await ensureClasses(from, upto);
  const rows = await query<TeacherStat>(
    `SELECT t.id, t.name, t.employment,
       COALESCE(SUM(c.status='taken' AND c.actual_teacher_id=t.id), 0) AS taken,
       COALESCE(SUM(c.status='taken' AND c.actual_teacher_id=t.id AND c.scheduled_teacher_id<>t.id), 0) AS covered,
       COALESCE(SUM(CASE WHEN c.status='taken' AND c.actual_teacher_id=t.id THEN c.duration_min ELSE 0 END), 0) AS minutes,
       COALESCE(SUM(c.status='student_absent' AND c.scheduled_teacher_id=t.id), 0) AS student_absent,
       COALESCE(SUM(c.status='cancelled' AND c.scheduled_teacher_id=t.id), 0) AS cancelled,
       COALESCE(SUM(c.status='scheduled' AND c.scheduled_teacher_id=t.id AND c.class_date <= ?), 0) AS pending
     FROM teachers t
     LEFT JOIN classes c ON (c.actual_teacher_id=t.id OR c.scheduled_teacher_id=t.id) AND c.class_date BETWEEN ? AND ?
     GROUP BY t.id, t.name, t.employment, t.active
     HAVING t.active=1 OR taken>0 OR student_absent>0 OR cancelled>0
     ORDER BY t.employment = 'part_time', t.name`,
    [upto, from, to],
  );
  const att = await query<{ teacher_id: number; present: number; half_day: number; leave: number; absent: number }>(
    `SELECT teacher_id, SUM(status='present') AS present, SUM(status='half_day') AS half_day, SUM(status='leave') AS \`leave\`, SUM(status='absent') AS absent
     FROM teacher_attendance WHERE att_date BETWEEN ? AND ? GROUP BY teacher_id`,
    [from, to],
  );
  const byT = new Map(att.map((a) => [a.teacher_id, a]));
  return rows.map((r) => ({
    ...r,
    present: Number(byT.get(r.id)?.present ?? 0), half_day: Number(byT.get(r.id)?.half_day ?? 0),
    leave: Number(byT.get(r.id)?.leave ?? 0), absent: Number(byT.get(r.id)?.absent ?? 0),
    taken: Number(r.taken), covered: Number(r.covered), minutes: Number(r.minutes),
    student_absent: Number(r.student_absent), cancelled: Number(r.cancelled), pending: Number(r.pending),
  }));
}

export type TakenClass = { id: number; class_date: string; start_time: string; duration_min: number; student: string; instrument: string; scheduled_teacher: string; covered: number; status: string };

export async function teacherClasses(month: string, teacherId: number) {
  const { from, to } = monthRange(month);
  return query<TakenClass>(
    `SELECT c.id, c.class_date, TIME_FORMAT(c.start_time,'%H:%i') AS start_time, c.duration_min, s.name AS student, i.name AS instrument,
            t.name AS scheduled_teacher, (c.scheduled_teacher_id <> ?) AS covered, c.status
     FROM classes c JOIN students s ON s.id=c.student_id JOIN instruments i ON i.id=c.instrument_id JOIN teachers t ON t.id=c.scheduled_teacher_id
     WHERE c.class_date BETWEEN ? AND ? AND ((c.status='taken' AND c.actual_teacher_id=?) OR (c.status<>'taken' AND c.scheduled_teacher_id=?))
     ORDER BY c.class_date, c.start_time`,
    [teacherId, from, to, teacherId, teacherId],
  );
}
