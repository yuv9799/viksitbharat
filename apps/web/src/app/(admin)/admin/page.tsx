"use client";

import { useQuery } from "@tanstack/react-query";
import { adminService } from "@/services/admin";
import { useAuth } from "@/features/authentication/auth-context";

const roleLabels: Record<string, string> = {
  resident: "Resident",
  healthcare_worker: "Healthcare worker",
  asha_worker: "ASHA worker",
  doctor: "Doctor",
  teacher: "Teacher",
  emergency_responder: "Emergency responder",
  village_administrator: "Village administrator",
  super_admin: "Super administrator",
};

function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: number;
  note?: string;
}) {
  return (
    <article className="surface min-w-0 p-5">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-bold text-[var(--brand)]">{value.toLocaleString()}</p>
      {note && <p className="mt-2 text-xs text-slate-500">{note}</p>}
    </article>
  );
}

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const overview = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: adminService.getOverview,
  });
  const data = overview.data;
  const modules = data?.modules;

  return (
    <div className="space-y-7">
      <section>
        <p className="text-sm font-medium text-[#138808]">Administration</p>
        <div className="mt-1 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Platform overview
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              Aggregated counts come from saved records. Personal health details
              are not shown in this workspace.
            </p>
          </div>
          <span className="w-fit rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-[var(--brand)]">
            {user?.role === "super_admin"
              ? "All villages"
              : data?.scope_village_id
                ? `Village ${data.scope_village_id.slice(0, 8)}…`
                : "Assigned village"}
          </span>
        </div>
      </section>

      {overview.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Loading administrative metrics">
          {Array.from({ length: 8 }, (_, index) => (
            <div className="surface h-32 animate-pulse bg-slate-100" key={index} />
          ))}
        </div>
      ) : overview.error ? (
        <section className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
          Administrative overview could not be loaded: {overview.error.message}
          <button
            className="ml-3 font-semibold underline"
            onClick={() => overview.refetch()}
            type="button"
          >
            Try again
          </button>
        </section>
      ) : data && modules ? (
        <>
          <section aria-label="Account and village totals" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Registered users" value={data.registered_users} />
            <Metric label="Active users" value={data.active_users} />
            <Metric label="Inactive users" value={data.inactive_users} />
            <Metric label="Verified users" value={data.verified_users} />
            <Metric label="Unverified users" value={data.unverified_users} note="No review workflow is configured yet" />
            <Metric label="Villages" value={data.villages} />
            <Metric label="Households" value={data.households} />
          </section>

          <section className="surface p-5 sm:p-6">
            <div>
              <h3 className="font-bold">Service record totals</h3>
              <p className="mt-1 text-sm text-slate-500">
                Counts are scoped to your authorization. They measure persisted
                records, not live service usage.
              </p>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {[
                ["Health screenings", modules.health_screenings],
                ["Pending health follow-ups", modules.pending_health_follow_ups],
                ["Maternal visits", modules.maternal_visits],
                ["Vaccination records", modules.vaccination_records],
                ["Water devices", modules.water_devices],
                ["Water readings", modules.water_readings],
                ["Courses", modules.courses],
                ["Students", modules.students],
                ["Assessments", modules.assessments],
                ["Safety incidents", modules.safety_incidents],
                ["Active safety incidents", modules.active_safety_incidents],
                ["Active disaster alerts", modules.active_disaster_alerts],
                ["Shelters", modules.shelters],
              ].map(([label, value]) => (
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4" key={label}>
                  <p className="text-sm text-slate-600">{label}</p>
                  <p className="mt-2 text-xl font-bold">{Number(value).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <div className="surface p-5 sm:p-6">
              <h3 className="font-bold">Recent registrations</h3>
              <p className="mt-1 text-sm text-slate-500">
                Minimal account metadata for the latest registrations.
              </p>
              {data.recent_registrations.length ? (
                <ul className="mt-4 divide-y divide-slate-100">
                  {data.recent_registrations.map((registration) => (
                    <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={registration.id}>
                      <div>
                        <p className="font-mono text-xs text-slate-600">
                          {registration.id.slice(0, 8)}…
                        </p>
                        <p className="mt-1 text-sm font-medium">
                          {roleLabels[registration.role] ?? registration.role}
                        </p>
                      </div>
                      <div className="text-right text-xs text-slate-500">
                        <p>{new Date(registration.created_at).toLocaleDateString()}</p>
                        <p className="mt-1">
                          {registration.is_active ? "Active" : "Inactive"} ·{" "}
                          {registration.is_verified ? "Verified" : "Unverified"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                  No registrations in this scope yet.
                </p>
              )}
            </div>
            <div className="surface p-5 sm:p-6">
              <h3 className="font-bold">Not yet instrumented</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Verification review decisions, API request telemetry, and
                rejected/suspended account states are not available in the
                backend yet. Audit history currently covers successful account
                and village administration writes only.
              </p>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
