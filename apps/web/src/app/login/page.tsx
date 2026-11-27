"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/authentication/auth-context";

export default function LoginPage() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    setRegistered(new URLSearchParams(window.location.search).get("registered") === "1");
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      await signIn(String(form.get("email")), String(form.get("password")));
      router.replace("/dashboard");
    } catch (reason) {
      setError(
        reason instanceof ApiError
          ? reason.message
          : "Unable to connect to the service. Check the API and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-[#f5f7fa] lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-[#08085f] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full border border-white/10" />
        <div className="absolute -bottom-36 -left-20 h-[30rem] w-[30rem] rounded-full border border-white/10" />
        <div className="relative flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-white text-lg font-bold text-[#000080]">
            G
          </div>
          <div>
            <p className="font-bold">GramSakhi AI</p>
            <p className="text-xs text-blue-100">Smart village ecosystem</p>
          </div>
        </div>
        <div className="relative max-w-xl">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.22em] text-orange-200">
            Community care, connected
          </p>
          <h1 className="text-4xl font-semibold leading-tight xl:text-5xl">
            Better village services begin with trusted information.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-blue-100">
            A secure workspace for health teams and residents to coordinate
            essential community services.
          </p>
        </div>
        <p className="relative text-xs text-blue-200">
          Built for accessible, accountable public services.
        </p>
      </section>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <p className="text-xl font-bold text-[#000080]">GramSakhi AI</p>
            <p className="text-sm text-slate-500">Smart village ecosystem</p>
          </div>
          <p className="text-sm font-semibold text-[#138808]">Welcome back</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight">Sign in</h2>
          <p className="mt-2 text-sm text-slate-600">
            Use your registered account to open your workspace.
          </p>
          {registered && (
            <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
              Account created. You can now sign in.
            </p>
          )}

          <form className="mt-8 space-y-5" onSubmit={submit}>
            <label className="block text-sm font-medium">
              Email address
              <input
                autoComplete="email"
                className="field mt-2"
                name="email"
                required
                type="email"
              />
            </label>
            <label className="block text-sm font-medium">
              Password
              <input
                autoComplete="current-password"
                className="field mt-2"
                minLength={8}
                name="password"
                required
                type="password"
              />
            </label>
            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
                {error}
              </p>
            )}
            <button className="button-primary w-full" disabled={busy} type="submit">
              {busy ? "Signing in…" : "Sign in securely"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to GramSakhi?{" "}
            <Link className="font-semibold text-[#000080] hover:underline" href="/register">
              Create a resident account
            </Link>
          </p>
          <p className="mt-8 border-t border-slate-200 pt-5 text-center text-xs leading-5 text-slate-500">
            Account access is protected by your assigned role. Staff accounts are
            provisioned by an administrator.
          </p>
        </div>
      </section>
    </main>
  );
}
