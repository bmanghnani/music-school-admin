# Music School Admin

Web app for the admin team of a music school: today's classes, recurring weekly scheduling, attendance with substitute teachers, monthly classes-per-teacher report, and monthly fee tracking with receipts.

Stack: Next.js 16 (App Router, server actions), MySQL (`mysql2`), cookie sessions (`jose` + `bcryptjs`). Times and dates are India time (IST), amounts in rupees.

## Run locally

```bash
cp .env.example .env.local   # fill in DB + secrets
npm install
npm run dev
```

Tables are created automatically on first request, along with default instruments and the first admin login from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## How classes work

- A **weekly slot** (Weekly schedule page, or a student's page) says: student, instrument, teacher, weekday, time.
- Class rows for a date are created from the slots the first time that date is viewed (dashboard, report), so there is no background job.
- Marking a class **Taken** records who actually took it (the scheduled teacher by default, or a substitute). The monthly report counts Taken classes per actual teacher.

## Fees

Each student is billed **monthly** or **per class**:

- Monthly: the student's own monthly fee if set, otherwise the instrument's monthly default (Settings) for each weekly slot.
- Per class: classes marked Taken in the month × the student's per-class rate, else the instrument's per-class fee, else the monthly default ÷ 4.

Payments can be partial; each one gets a printable receipt.

## Teacher attendance

Teachers are full time or part time. The Teacher attendance page marks each day as Present, Half day, Leave or Absent with optional in/out times, and the monthly report shows the totals next to classes taken.
