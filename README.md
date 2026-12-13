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

Fee due for a month = the student's own monthly fee if set, otherwise the instrument's default fee (Settings) for each weekly slot. Payments can be partial; each one gets a printable receipt.
