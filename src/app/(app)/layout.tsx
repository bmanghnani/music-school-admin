import { Suspense } from "react";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { monthRange, todayIST } from "@/lib/dates";
import { logout } from "../actions";
import { NavLinks, NavList } from "@/components/nav-links";

const SCHOOL = process.env.SCHOOL_NAME || "Music School";

async function UserBox() {
  const u = await getUser();
  if (!u) return null;
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="hidden text-slate-500 sm:inline">{u.name}</span>
      <Link href="/account" className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50">
        Change password
      </Link>
      <form action={logout}>
        <button className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50">Log out</button>
      </form>
    </div>
  );
}

async function Stats() {
  const u = await getUser();
  if (!u) return null;
  const today = todayIST();
  const { from, to } = monthRange(today.slice(0, 7));
  const [r] = await query<{ teachers: number; students: number; taken: number; enquiries: number }>(
    `SELECT (SELECT COUNT(*) FROM teachers WHERE active=1) AS teachers,
            (SELECT COUNT(*) FROM students WHERE active=1) AS students,
            (SELECT COUNT(*) FROM classes WHERE status='taken' AND class_date BETWEEN ? AND ?) AS taken,
            (SELECT COUNT(*) FROM leads WHERE status NOT IN ('enrolled','lost')) AS enquiries`,
    [from, to],
  );
  const cards: [number, string, string][] = [
    [Number(r.teachers), "Teachers", "bg-ink"],
    [Number(r.students), "Students", "bg-sky"],
    [Number(r.taken), "Classes taken this month", "bg-ember"],
    [Number(r.enquiries), "Open enquiries", "bg-ink"],
  ];
  return (
    <>
      <div className="eyebrow hidden text-right sm:block">
        {r.teachers} teachers · {r.students} students · {r.taken} classes this month
      </div>
      <div className="col-span-full mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map(([n, label, bar]) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-[0_8px_24px_-18px_rgba(42,35,32,0.25)]">
            <div className={`mb-3 h-1 w-8 rounded-full ${bar}`} />
            <div className="text-4xl font-extrabold tracking-tight text-ink">{n.toLocaleString("en-IN")}</div>
            <div className="eyebrow mt-1">{label}</div>
          </div>
        ))}
      </div>
    </>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-paper">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ember text-base text-white">♪</span>
            <span className="leading-tight">
              <span className="block text-sm font-bold text-ink">Admin panel</span>
              <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">Full institute access</span>
            </span>
          </Link>
          <div className="ml-auto">
            <Suspense fallback={null}>
              <UserBox />
            </Suspense>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <div className="grid grid-cols-[1fr_auto] items-end gap-x-4">
          <div>
            <div className="eyebrow">Institute operations</div>
            <div className="mt-1 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{SCHOOL} · Admin panel</div>
          </div>
          <Suspense fallback={<div />}>
            <Stats />
          </Suspense>
        </div>

        <nav className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-cream p-1.5">
          <Suspense fallback={<NavList path="" />}>
            <NavLinks />
          </Suspense>
        </nav>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
