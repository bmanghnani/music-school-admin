import { Suspense } from "react";
import { login } from "../actions";
import { btn, input, one, type SP } from "@/components/ui";

async function Err({ searchParams }: { searchParams: SP }) {
  const err = one((await searchParams).err);
  return err ? <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Wrong email or password.</p> : null;
}

export default function LoginPage({ searchParams }: { searchParams: SP }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form action={login} className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-xl font-semibold">🎵 Music School Admin</h1>
          <p className="text-sm text-slate-500">Sign in with your staff login</p>
        </div>
        <Suspense fallback={null}>
          <Err searchParams={searchParams} />
        </Suspense>
        <input name="email" type="email" required placeholder="Email" autoComplete="username" className={input} />
        <input name="password" type="password" required placeholder="Password" autoComplete="current-password" className={input} />
        <button className={`${btn} w-full`}>Sign in</button>
      </form>
    </div>
  );
}
