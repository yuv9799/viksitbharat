"use client";

import Link from "next/link";
import { useAuth } from "@/features/authentication/auth-context";
import { VistaTitle } from "@/features/verticals/brand";
import { VerticalArt } from "@/features/verticals/vertical-banner";
import { allowedModules, learningModule, verticals } from "@/features/verticals/verticals";

export default function DashboardPage() {
  const { user } = useAuth();
  const role = user?.role ?? "resident";

  return (
    <div className="space-y-7">
      <section className="vista-sky rounded-2xl px-5 py-7 text-center">
        <VistaTitle as="h2" className="text-3xl sm:text-4xl" />
        <p className="mt-2 border-t border-slate-300/70 pt-2 text-sm text-slate-600 sm:mx-auto sm:max-w-xl sm:text-lg">
          Integrated CPS Solutions for Rural Development
        </p>
        <p className="mt-3 text-sm text-slate-600">
          Namaste, {user?.full_name.split(" ")[0]}. Choose a service available to your account.
        </p>
      </section>

      <section aria-label="Verticals" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {verticals.map((vertical) => {
          const modules = allowedModules(vertical, role);
          return (
            <article className="surface flex flex-col overflow-hidden" key={vertical.id}>
              <VerticalArt className="aspect-[5/2]" vertical={vertical} />
              <h3 className="px-5 py-3 text-center text-base font-bold text-white" style={{ background: vertical.color }}>
                {vertical.title}
              </h3>
              <div className="flex flex-1 flex-col gap-2 p-4">
                <p className="px-1 text-sm leading-6 text-slate-600">{vertical.summary}</p>
                {modules.map((item) => (
                  <Link
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5 transition hover:border-slate-400 hover:bg-slate-50"
                    href={item.href}
                    key={item.href}
                  >
                    <span>
                      <span className="block text-sm font-semibold">{item.title}</span>
                      <span className="block text-xs leading-5 text-slate-500">{item.description}</span>
                    </span>
                    <span aria-hidden="true" className="font-bold" style={{ color: vertical.color }}>→</span>
                  </Link>
                ))}
                {vertical.modules.length > 0 && modules.length === 0 && (
                  <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                    Your role does not have access to these services.
                  </p>
                )}
                {vertical.planned.map((name) => (
                  <p className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-sm text-slate-500" key={name}>
                    {name}
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">Planned</span>
                  </p>
                ))}
              </div>
            </article>
          );
        })}
      </section>

      {learningModule.roles.includes(role) && (
        <section className="surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-bold">{learningModule.title}</h3>
            <p className="mt-1 text-sm text-slate-600">{learningModule.description}</p>
          </div>
          <Link className="button-secondary shrink-0" href={learningModule.href}>Open learning hub</Link>
        </section>
      )}

      {allowedModules(verticals.find((vertical) => vertical.id === "safety")!, role).some((item) => item.href === "/women-safety") && (
        <section className="surface flex flex-col gap-4 border-l-4 border-l-[#642a94] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-bold">Need urgent assistance?</h3>
            <p className="mt-1 text-sm text-slate-600">
              Open NariSuraksha to access the emergency workflow available to your account.
            </p>
          </div>
          <Link className="button-primary shrink-0" href="/women-safety">Open NariSuraksha</Link>
        </section>
      )}
    </div>
  );
}
