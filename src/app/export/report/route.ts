import { getUser } from "@/lib/auth";
import { isMonth, todayIST } from "@/lib/dates";
import { monthlyTeacherReport } from "@/lib/report";

function csv(v: string | number) {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: Request) {
  if (!(await getUser())) return new Response("Unauthorized", { status: 401 });
  const m = new URL(req.url).searchParams.get("month");
  const month = isMonth(m) ? m : todayIST().slice(0, 7);
  const rows = await monthlyTeacherReport(month);
  const lines = [
    ["Teacher", "Classes taken", "As substitute", "Hours", "Student absent", "Cancelled", "Not marked"].join(","),
    ...rows.map((r) => [csv(r.name), r.taken, r.covered, (r.minutes / 60).toFixed(1), r.student_absent, r.cancelled, r.pending].join(",")),
  ];
  return new Response("﻿" + lines.join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="teacher-report-${month}.csv"` },
  });
}
