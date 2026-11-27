"use client";

import Link from "next/link";
import { useAuth } from "@/features/authentication/auth-context";
import type { UserRole } from "@/lib/api";

const serviceCatalog: {
  href: string;
  title: string;
  description: string;
  roles: UserRole[];
}[] = [
  {
    href: "/health",
    title: "AI Health Guardian",
    description: "View authorized resident profiles and recorded screening history.",
    roles: ["resident", "healthcare_worker", "asha_worker", "doctor", "village_administrator", "super_admin"],
  },
  {
    href: "/maternal-care",
    title: "Mother & Child Care",
    description: "Access maternal visits, follow-ups and vaccination records.",
    roles: ["resident", "healthcare_worker", "asha_worker", "doctor", "village_administrator", "super_admin"],
  },
  {
    href: "/water",
    title: "JalRakshak",
    description: "Review village water devices and staff-entered readings.",
    roles: ["resident", "healthcare_worker", "asha_worker", "doctor", "village_administrator", "super_admin"],
  },
  {
    href: "/education",
    title: "Digital Learning Hub",
    description: "Explore village courses and authorized learning records.",
    roles: ["resident", "teacher", "village_administrator", "super_admin"],
  },
  {
    href: "/women-safety",
    title: "NariSuraksha",
    description: "Manage personal emergency contacts or respond to incidents.",
    roles: ["resident", "emergency_responder", "village_administrator", "super_admin"],
  },
  {
    href: "/disaster-management",
    title: "DisasterShield",
    description: "Review village alerts and shelter information.",
    roles: ["resident", "healthcare_worker", "asha_worker", "doctor", "teacher", "emergency_responder", "village_administrator", "super_admin"],
  },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const availableServices = serviceCatalog.filter((service) =>
    service.roles.includes(user?.role ?? "resident"),
  );

  return (
    <div className="space-y-7">
      <section>
        <p className="text-sm font-medium text-[#138808]">Your village services</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Namaste, {user?.full_name.split(" ")[0]}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Choose a service to view information and actions available to your
          account. Your personal records stay within the relevant service.
        </p>
      </section>

      <section aria-label="Available services" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {availableServices.map((service, index) => (
          <Link
            className="surface group flex min-h-48 flex-col p-5 transition hover:-translate-y-0.5 hover:border-[#000080]/20 hover:shadow-md sm:p-6"
            href={service.href}
            key={service.href}
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fff1e2] text-lg font-bold text-[#8b4b00]" aria-hidden="true">
              {index + 1}
            </span>
            <h3 className="mt-4 font-bold group-hover:text-[#000080]">{service.title}</h3>
            <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">
              {service.description}
            </p>
            <span className="mt-4 text-sm font-semibold text-[#000080]">
              Open service <span aria-hidden="true">→</span>
            </span>
          </Link>
        ))}
      </section>

      <section className="surface flex flex-col gap-4 border-l-4 border-l-[#FF9933] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h3 className="font-bold">Need urgent assistance?</h3>
          <p className="mt-1 text-sm text-slate-600">
            Open NariSuraksha to access the emergency workflow available to your account.
          </p>
        </div>
        <Link className="button-primary shrink-0" href="/women-safety">
          Open NariSuraksha
        </Link>
      </section>
    </div>
  );
}
