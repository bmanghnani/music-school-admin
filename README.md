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

## Enquiries

Leads from walk-ins, calls and online. Each enquiry records who added it and who handles it, the instruments they're interested in, source, preferred time, a status (New → Contacted → Demo scheduled → Demo done → Enrolled / Lost with reason), a follow-up date, and a timeline of comments with each staff member's name. A duplicate-phone check runs on create, follow-ups due show on the Today page, and "Convert to student" creates the student record. The page also shows this month's enquiries and conversions by source.
