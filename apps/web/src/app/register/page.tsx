"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ApiError, api } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm_password"))) {
      setError("Passwords do not match.");
      setBusy(false);
      return;
    }

    const phone = String(form.get("phone_number")).trim();
    try {
      await api.auth.register({
        email: String(form.get("email")).trim(),
        full_name: String(form.get("full_name")).trim(),
        ...(phone ? { phone_number: phone } : {}),
        role: "resident",
        password,
      });
      router.replace("/login?registered=1");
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
    <main className="grid min-h-screen place-items-center bg-[#f5f7fa] px-4 py-10">
      <section className="surface w-full max-w-lg p-6 sm:p-9">
        <Link className="text-sm font-bold text-[#000080]" href="/login">
          ← GramSakhi AI
        </Link>
        <h1 className="mt-7 text-3xl font-bold">Create resident account</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Public registration creates resident accounts only. Health worker and
          administrator access must be assigned by an authorized administrator.
        </p>
        <form className="mt-7 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium">
            Full name
            <input className="field mt-2" name="full_name" required maxLength={255} />
          </label>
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
            Phone number <span className="font-normal text-slate-500">(optional)</span>
            <input
              autoComplete="tel"
              className="field mt-2"
              name="phone_number"
              type="tel"
            />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input
              autoComplete="new-password"
              className="field mt-2"
              minLength={8}
              name="password"
              required
              type="password"
            />
          </label>
          <label className="block text-sm font-medium">
            Confirm password
            <input
              autoComplete="new-password"
              className="field mt-2"
              minLength={8}
              name="confirm_password"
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
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-slate-600">
          Already registered?{" "}
          <Link className="font-semibold text-[#000080] hover:underline" href="/login">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
