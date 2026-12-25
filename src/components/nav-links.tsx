"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Today" },
  { href: "/enquiries", label: "Enquiries" },
  { href: "/schedule", label: "Schedule" },
  { href: "/students", label: "Students" },
  { href: "/teachers", label: "Teachers" },
  { href: "/attendance", label: "Attendance" },
  { href: "/reports", label: "Performance" },
  { href: "/fees", label: "Fees" },
  { href: "/settings", label: "Settings" },
];

export function NavLinks() {
  return <NavList path={usePathname()} />;
}

export function NavList({ path }: { path: string }) {
  return (
    <div className="flex min-w-max gap-1 text-sm">
      {LINKS.map((l, i) => {
        const active = path !== "" && (l.href === "/" ? path === "/" : path.startsWith(l.href));
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`whitespace-nowrap rounded-xl px-4 py-2 font-semibold transition-colors ${active ? "bg-ink text-white shadow-sm" : "text-slate-700 hover:bg-white/70"}`}
          >
            <span className={active ? "text-white/60" : "text-slate-400"}>{String(i + 1).padStart(2, "0")}</span> {l.label}
          </Link>
        );
      })}
    </div>
  );
}
