"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/features/authentication/auth-context";

const navigation = [
  { href: "/dashboard", label: "Overview", glyph: "◫" },
];

const maternalRoles = new Set([
  "resident",
  "healthcare_worker",
  "asha_worker",
  "doctor",
  "village_administrator",
  "super_admin",
]);

const educationRoles = new Set([
  "resident",
  "teacher",
  "village_administrator",
  "super_admin",
]);

const safetyRoles = new Set([
  "resident",
  "emergency_responder",
  "village_administrator",
  "super_admin",
]);

const disasterRoles = new Set([
  "resident",
  "healthcare_worker",
  "asha_worker",
  "doctor",
  "teacher",
  "emergency_responder",
  "village_administrator",
  "super_admin",
]);

const roleLabels: Record<string, string> = {
  resident: "Resident",
  healthcare_worker: "Healthcare Worker",
  asha_worker: "ASHA Worker",
  doctor: "Doctor",
  teacher: "Teacher",
  emergency_responder: "Emergency Responder",
  village_administrator: "Village Administrator",
  super_admin: "Super Administrator",
};

function titleFromPath(pathname: string): string {
  if (pathname === "/dashboard") return "Overview";
  if (pathname === "/health") return "AI Health Guardian";
  if (pathname === "/maternal-care") return "Mother & Child Care";
  if (pathname === "/water") return "JalRakshak";
  if (pathname === "/education") return "Digital Learning Hub";
  if (pathname === "/women-safety") return "NariSuraksha";
  if (pathname === "/disaster-management") return "DisasterShield";
  return "GramSakhi AI";
}

export default function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { user, loading, authError, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => setMobileOpen(false), [pathname]);

  if (loading || (!user && !authError)) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f7fa]">
        <div className="flex items-center gap-3 text-sm text-slate-600" role="status">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-[#000080]" />
          Verifying your secure session…
        </div>
      </main>
    );
  }
  if (!user && authError) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f7fa] px-4">
        <section className="surface max-w-lg p-6 text-center">
          <h1 className="text-xl font-bold">Session could not be verified</h1>
          <p className="mt-3 text-sm text-slate-600">{authError}</p>
          <button className="button-primary mt-5" onClick={() => router.replace("/login")}>
            Go to sign in
          </button>
        </section>
      </main>
    );
  }
  if (!user) return null;

  const heading = titleFromPath(pathname);
  const visibleNavigation = [
    ...navigation,
    ...(maternalRoles.has(user.role)
      ? [
          { href: "/health", label: "AI Health Guardian", glyph: "+" },
          { href: "/maternal-care", label: "Mother & Child Care", glyph: "M" },
          { href: "/water", label: "JalRakshak", glyph: "W" },
        ]
      : []),
    ...(educationRoles.has(user.role)
      ? [{ href: "/education", label: "Digital Learning Hub", glyph: "L" }]
      : []),
    ...(safetyRoles.has(user.role)
      ? [{ href: "/women-safety", label: "NariSuraksha", glyph: "S" }]
      : []),
    ...(disasterRoles.has(user.role)
      ? [{ href: "/disaster-management", label: "DisasterShield", glyph: "D" }]
      : []),
  ];
  const initials = user.full_name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#f5f7fa] text-[#172033]">
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[17rem] flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[4.5rem] items-center gap-3 border-b border-slate-100 px-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#000080] text-lg font-bold text-white">
            G
          </div>
          <div>
            <p className="font-bold leading-5">GramSakhi AI</p>
            <p className="text-xs text-slate-500">Village services</p>
          </div>
        </div>
        <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-6">
          <p className="px-3 pb-2 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-slate-400">
            Workspace
          </p>
          {visibleNavigation.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                  active
                    ? "bg-blue-50 text-[#000080]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <span aria-hidden="true" className="grid w-5 place-items-center text-lg">
                  {item.glyph}
                </span>
                {item.label}
              </Link>
            );
          })}
          <div className="mx-3 mt-8 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-700">Module rollout</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Health, maternal-care, water, learning, safety and disaster
              records are connected to the village API. Other modules are not
              enabled until their workflows are ready.
            </p>
          </div>
        </nav>
        <div className="border-t border-slate-100 p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#fff1e2] text-sm font-bold text-[#8b4b00]">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.full_name}</p>
              <p className="truncate text-xs text-slate-500">
                {roleLabels[user.role] ?? user.role}
              </p>
            </div>
            <button
              className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              onClick={() => {
                signOut();
                router.replace("/login");
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="min-h-screen lg:pl-[17rem]">
        <header className="sticky top-0 z-20 flex h-[4.5rem] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              className="grid h-10 w-10 place-items-center rounded-lg border border-slate-200 text-lg lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              ☰
            </button>
            <div>
              <p className="text-xs text-slate-500">GramSakhi AI / {heading}</p>
              <h1 className="text-sm font-bold sm:text-base">{heading}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(user.role === "village_administrator" ||
              user.role === "super_admin") && (
              <Link
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[#000080] hover:bg-blue-50 sm:text-sm"
                href="/admin"
              >
                Admin
              </Link>
            )}
            <div className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Secure workspace
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
