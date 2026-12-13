"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Today" },
  { href: "/enquiries", label: "Enquiries" },
  { href: "/schedule", label: "Weekly schedule" },
  { href: "/students", label: "Students" },
  { href: "/teachers", label: "Teachers" },
  { href: "/attendance", label: "Teacher attendance" },
  { href: "/reports", label: "Monthly report" },
  { href: "/fees", label: "Fees" },
  { href: "/settings", label: "Settings" },
];

export function NavLinks() {
  return <NavList path={usePathname()} />;
}

export function NavList({ path }: { path: string }) {
  return (
    <nav className="flex flex-wrap gap-1 text-sm">
      {LINKS.map((l) => {
        const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link key={l.href} href={l.href} className={`rounded-md px-2.5 py-1.5 ${active ? "bg-indigo-50 font-medium text-indigo-700" : "text-slate-600 hover:bg-slate-100"}`}>
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
