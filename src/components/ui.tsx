import Link from "next/link";
import type { ReactNode } from "react";

export function Flash({ msg, err }: { msg?: string; err?: string }) {
  if (err) return <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{err}</div>;
  if (msg) return <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</div>;
  return null;
}

export function PageHeader({ title, sub, children, large }: { title: string; sub?: ReactNode; children?: ReactNode; large?: boolean }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        {large ? <h1 className="text-2xl font-extrabold tracking-tight text-ink">{title}</h1> : <h1 className="eyebrow">{title}</h1>}
        {sub && <div className="mt-1.5 text-sm text-slate-500">{sub}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_0_rgba(42,35,32,0.04),0_8px_24px_-16px_rgba(42,35,32,0.18)] ${className}`}>
      {title && <h2 className="eyebrow mb-4">{title}</h2>}
      {children}
    </section>
  );
}

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1 text-sm ${className}`}>
      <span className="font-medium text-slate-600">{label}</span>
      {children}
    </label>
  );
}

export const input = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-100";
export const btn = "inline-flex items-center justify-center gap-1.5 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-black disabled:opacity-50";
export const btnGhost = "inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50";
export const btnSmall = "inline-flex items-center justify-center rounded-full px-3 py-1.5 text-xs font-semibold";

export function LinkButton({ href, children, ghost }: { href: string; children: ReactNode; ghost?: boolean }) {
  return (
    <Link href={href} className={ghost ? btnGhost : btn}>
      {children}
    </Link>
  );
}

const STATUS_STYLE: Record<string, string> = {
  scheduled: "bg-slate-100 text-slate-600",
  taken: "bg-emerald-50 text-emerald-700",
  student_absent: "bg-amber-50 text-amber-700",
  cancelled: "bg-red-50 text-red-600",
};
export const STATUS_LABEL: Record<string, string> = {
  scheduled: "Pending",
  taken: "Taken",
  student_absent: "Student absent",
  cancelled: "Cancelled",
};
export function StatusBadge({ status }: { status: string }) {
  return <span className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] ${STATUS_STYLE[status] ?? ""}`}>{STATUS_LABEL[status] ?? status}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-sm text-slate-500">{children}</p>;
}

export function Loading() {
  return <div className="animate-pulse p-6 text-sm text-slate-400">Loading…</div>;
}

export type SP = Promise<Record<string, string | string[] | undefined>>;
export function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/** Round initial badge, as used next to people's names. */
export function Avatar({ name, tone = "sky" }: { name: string; tone?: "sky" | "ember" | "ink" }) {
  const bg = tone === "ember" ? "bg-ember" : tone === "ink" ? "bg-ink" : "bg-sky";
  return (
    <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${bg} font-mono text-xs font-medium text-white`}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** Small uppercase status pill. */
export function Pill({ children, tone = "green" }: { children: ReactNode; tone?: "green" | "grey" | "amber" | "red" | "blue" }) {
  const t = { green: "bg-emerald-50 text-emerald-700", grey: "bg-slate-100 text-slate-500", amber: "bg-amber-50 text-amber-700", red: "bg-red-50 text-red-600", blue: "bg-indigo-50 text-indigo-700" }[tone];
  return <span className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] ${t}`}>{children}</span>;
}

/** Tables share one look: cream header row, roomy rows. */
export const tableWrap = "overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-[0_8px_24px_-18px_rgba(42,35,32,0.2)]";
