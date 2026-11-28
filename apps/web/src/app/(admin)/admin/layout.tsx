"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/features/authentication/auth-context";
import { BrandMark } from "@/features/verticals/brand";
import { VerticalBanner } from "@/features/verticals/vertical-banner";
import { verticals } from "@/features/verticals/verticals";

const adminRoles = new Set(["village_administrator", "super_admin"]);

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
    else if (!loading && user && !adminRoles.has(user.role)) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  if (loading || !user || !adminRoles.has(user.role)) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f5f7fa]">
        <p className="text-sm text-slate-600" role="status">
          Verifying administration access…
        </p>
      </main>
    );
  }

  const links = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/users", label: "User management" },
    { href: "/admin/villages", label: "Village management" },
    { href: "/admin/audit-logs", label: "Audit logs" },
  ];
  const pageTitle =
    links.find((link) => link.href === pathname)?.label ?? "Administration";

  return (
    <div className="min-h-screen bg-[#f5f7fa] text-[#172033] lg:flex">
      <aside className="flex w-full flex-col border-b border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:border-b-0 lg:border-r">
        <div className="flex h-[4.5rem] items-center gap-3 border-b border-slate-100 px-6">
          <BrandMark />
        </div>
        <nav aria-label="Administration navigation" className="flex gap-2 overflow-x-auto p-3 lg:flex-1 lg:flex-col lg:py-6">
          <p className="hidden px-3 pb-2 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-slate-400 lg:block">
            Administration
          </p>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className={`rounded-xl px-3 py-3 text-sm font-medium ${
                pathname === link.href
                  ? "bg-emerald-50 text-[var(--brand)]"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-slate-100 p-4 lg:block">
          <p className="truncate text-sm font-semibold">{user.full_name}</p>
          <p className="mt-1 text-xs capitalize text-slate-500">
            {user.role.replace(/_/g, " ")}
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-flex text-sm font-semibold text-[var(--brand)] hover:underline"
          >
            ← Back to services
          </Link>
        </div>
      </aside>
      <div className="min-w-0 flex-1 lg:ml-64">
        <header className="sticky top-0 z-20 flex h-[4.5rem] items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-8">
          <div>
            <p className="text-xs text-slate-500">GramSakhi AI / Administration</p>
            <h1 className="text-sm font-bold sm:text-base">{pageTitle}</h1>
          </div>
          <Link
            href="/dashboard"
            className="text-sm font-semibold text-[var(--brand)] hover:underline lg:hidden"
          >
            Services
          </Link>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
          <VerticalBanner vertical={verticals.find((vertical) => vertical.id === "governance")!} />
          {children}
        </main>
      </div>
    </div>
  );
}
