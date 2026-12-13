import { Suspense } from "react";
import Link from "next/link";
import { getUser } from "@/lib/auth";
import { logout } from "../actions";
import { NavLinks, NavList } from "@/components/nav-links";

async function UserBox() {
  const u = await getUser();
  if (!u) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <Link href="/account" className="text-slate-600 hover:text-slate-900">{u.name}</Link>
      <form action={logout}>
        <button className="text-slate-500 hover:text-red-600">Log out</button>
      </form>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="font-semibold text-indigo-700">🎵 Music School</Link>
          <Suspense fallback={<NavList path="" />}>
            <NavLinks />
          </Suspense>
          <div className="ml-auto">
            <Suspense fallback={null}>
              <UserBox />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
