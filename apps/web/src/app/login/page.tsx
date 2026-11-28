"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/authentication/auth-context";
import { AuthShell } from "@/features/verticals/auth-shell";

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
    <AuthShell>
      <p className="text-sm font-semibold text-[#138808]">Welcome back</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Sign in</h1>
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
        <Link className="font-semibold text-[var(--brand)] hover:underline" href="/register">
          Create a resident account
        </Link>
      </p>
      <p className="mt-8 border-t border-slate-200 pt-5 text-center text-xs leading-5 text-slate-500">
        Account access is protected by your assigned role. Staff accounts are
        provisioned by an administrator.
      </p>
    </AuthShell>
  );
}
