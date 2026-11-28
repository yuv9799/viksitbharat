"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/authentication/auth-context";
import {
  disasterService,
  type CreateDisasterAlert,
  type CreateDisasterShelter,
  type DisasterSeverity,
  type DisasterType,
} from "@/services/disaster";

const managerRoles = new Set([
  "emergency_responder",
  "village_administrator",
  "super_admin",
]);
const alertTypes: DisasterType[] = [
  "flood",
  "cyclone",
  "earthquake",
  "tsunami",
  "landslide",
  "heat_wave",
  "cold_wave",
  "epidemic",
];
const severityLevels: DisasterSeverity[] = ["low", "moderate", "high", "severe"];

function optionalText(form: FormData, key: string): string | undefined {
  return String(form.get(key) ?? "").trim() || undefined;
}

function optionalNumber(form: FormData, key: string): number | undefined {
  const value = String(form.get(key) ?? "").trim();
  return value === "" ? undefined : Number(value);
}

function errorText(error: Error): string {
  return error instanceof ApiError
    ? error.message
    : "The service could not be reached. Check the API connection and try again.";
}

export default function DisasterManagementPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = managerRoles.has(user?.role ?? "");
  const [notice, setNotice] = useState("");

  const alerts = useQuery({
    queryKey: ["disaster", "alerts"],
    queryFn: () => disasterService.listAlerts({ active_only: true, skip: 0, limit: 50 }),
  });
  const shelters = useQuery({
    queryKey: ["disaster", "shelters"],
    queryFn: () => disasterService.listShelters({ active_only: true, skip: 0, limit: 50 }),
  });

  const createAlert = useMutation({
    mutationFn: disasterService.createAlert,
    onSuccess: async () => {
      setNotice("Village alert published to the application.");
      await queryClient.invalidateQueries({ queryKey: ["disaster", "alerts"] });
    },
  });
  const deactivateAlert = useMutation({
    mutationFn: disasterService.deactivateAlert,
    onSuccess: async () => {
      setNotice("Alert deactivated.");
      await queryClient.invalidateQueries({ queryKey: ["disaster", "alerts"] });
    },
  });
  const createShelter = useMutation({
    mutationFn: disasterService.createShelter,
    onSuccess: async () => {
      setNotice("Shelter added to the village directory.");
      await queryClient.invalidateQueries({ queryKey: ["disaster", "shelters"] });
    },
  });
  const updateShelter = useMutation({
    mutationFn: ({
      shelterId,
      occupants,
    }: {
      shelterId: string;
      occupants: number;
    }) => disasterService.updateShelter(shelterId, { current_occupants: occupants }),
    onSuccess: async () => {
      setNotice("Shelter occupancy updated.");
      await queryClient.invalidateQueries({ queryKey: ["disaster", "shelters"] });
    },
  });

  async function submitAlert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload: CreateDisasterAlert = {
      alert_type: String(form.get("alert_type")) as DisasterType,
      severity: String(form.get("severity")) as DisasterSeverity,
      title: String(form.get("title") ?? "").trim(),
      description: optionalText(form, "description"),
      affected_area: optionalText(form, "affected_area"),
      alert_level: optionalText(form, "alert_level"),
      start_time: String(form.get("start_time")),
      expires_at: optionalText(form, "expires_at"),
      ...(user?.role === "super_admin"
        ? { village_id: optionalText(form, "village_id") }
        : {}),
    };
    await createAlert.mutateAsync(payload);
    formElement.reset();
  }

  async function submitShelter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload: CreateDisasterShelter = {
      name: String(form.get("name") ?? "").trim(),
      capacity: optionalNumber(form, "capacity"),
      location_lat: optionalNumber(form, "location_lat"),
      location_lon: optionalNumber(form, "location_lon"),
      address: optionalText(form, "address"),
      facilities: optionalText(form, "facilities"),
      ...(user?.role === "super_admin"
        ? { village_id: optionalText(form, "village_id") }
        : {}),
    };
    await createShelter.mutateAsync(payload);
    formElement.reset();
  }

  const mutationError =
    createAlert.error ??
    deactivateAlert.error ??
    createShelter.error ??
    updateShelter.error;

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-[#138808]">DisasterShield</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Preparedness &amp; village alerts
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Review manually issued alerts and shelter availability. This view has
          no live government alert feed, predictive model, map-tile service or
          external notification delivery.
        </p>
      </section>

      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
          {notice}
        </p>
      )}
      {mutationError && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {errorText(mutationError)}
        </p>
      )}

      {canManage && (
        <section className="surface p-5 sm:p-6">
          <h3 className="font-bold">Issue a village alert</h3>
          <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={submitAlert}>
            <label className="text-sm font-medium">
              Alert type
              <select className="field mt-1" name="alert_type">
                {alertTypes.map((type) => (
                  <option key={type} value={type}>{type.replace(/_/g, " ")}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Severity
              <select className="field mt-1" name="severity">
                {severityLevels.map((severity) => (
                  <option key={severity} value={severity}>{severity}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Alert level
              <select className="field mt-1" name="alert_level">
                <option value="watch">Watch</option>
                <option value="warning">Warning</option>
                <option value="emergency">Emergency</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              Title
              <input className="field mt-1" maxLength={255} name="title" required />
            </label>
            <label className="text-sm font-medium">
              Affected area
              <input className="field mt-1" maxLength={255} name="affected_area" />
            </label>
            <label className="text-sm font-medium">
              Starts
              <input className="field mt-1" name="start_time" required type="datetime-local" />
            </label>
            <label className="text-sm font-medium">
              Expires (optional)
              <input className="field mt-1" name="expires_at" type="datetime-local" />
            </label>
            {user?.role === "super_admin" && (
              <label className="text-sm font-medium">
                Village ID
                <input className="field mt-1" name="village_id" required />
              </label>
            )}
            <label className="text-sm font-medium sm:col-span-2 lg:col-span-3">
              Public instructions and details
              <textarea className="field mt-1 min-h-20" name="description" />
            </label>
            <button className="button-primary sm:col-span-2 lg:col-span-3 lg:justify-self-start" disabled={createAlert.isPending} type="submit">
              {createAlert.isPending ? "Publishing…" : "Publish alert"}
            </button>
          </form>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold">Active village alerts</h3>
              <p className="mt-1 text-sm text-slate-500">Manually issued records</p>
            </div>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
              {alerts.data?.total ?? "—"}
            </span>
          </div>
          {alerts.error && (
            <p className="mt-3 text-sm text-red-700" role="alert">
              Alerts could not be loaded: {errorText(alerts.error)}
            </p>
          )}
          {alerts.isPending ? (
            <p className="mt-4 text-sm text-slate-500" role="status">Loading alerts…</p>
          ) : alerts.data?.items.length ? (
            <div className="mt-4 space-y-3">
              {alerts.data.items.map((alert) => (
                <article className="rounded-xl border border-amber-100 bg-amber-50/50 p-4" key={alert.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{alert.title}</p>
                      <p className="mt-1 text-xs capitalize text-slate-500">
                        {alert.alert_type.replace(/_/g, " ")} · {alert.severity} · {alert.alert_level || "notice"}
                      </p>
                    </div>
                    {canManage && (
                      <button
                        className="text-xs font-medium text-red-700 underline"
                        disabled={deactivateAlert.isPending}
                        onClick={() => deactivateAlert.mutate(alert.id)}
                        type="button"
                      >
                        Deactivate
                      </button>
                    )}
                  </div>
                  {alert.description && <p className="mt-2 text-sm text-slate-700">{alert.description}</p>}
                  <p className="mt-2 text-xs text-slate-500">
                    {alert.affected_area ? `${alert.affected_area} · ` : ""}
                    From {new Date(alert.start_time).toLocaleString()}
                    {alert.expires_at ? ` · Until ${new Date(alert.expires_at).toLocaleString()}` : ""}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
              No active village alerts have been entered.
            </p>
          )}
        </section>

        <section className="surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold">Village shelters</h3>
              <p className="mt-1 text-sm text-slate-500">Recorded locations and capacity</p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-blue-900">
              {shelters.data?.total ?? "—"}
            </span>
          </div>
          {shelters.error && (
            <p className="mt-3 text-sm text-red-700" role="alert">
              Shelters could not be loaded: {errorText(shelters.error)}
            </p>
          )}
          {shelters.isPending ? (
            <p className="mt-4 text-sm text-slate-500" role="status">Loading shelters…</p>
          ) : shelters.data?.items.length ? (
            <div className="mt-4 space-y-3">
              {shelters.data.items.map((shelter) => (
                <article className="rounded-xl border border-slate-100 p-4" key={shelter.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{shelter.name}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        {shelter.address || "Address not recorded"}
                      </p>
                    </div>
                    {canManage && (
                      <label className="text-xs font-medium text-slate-600">
                        Occupants
                        <input
                          className="field mt-1 w-24"
                          defaultValue={shelter.current_occupants ?? 0}
                          min="0"
                          max={shelter.capacity ?? undefined}
                          onBlur={(event) => {
                            const occupants = Number(event.currentTarget.value);
                            if (occupants !== (shelter.current_occupants ?? 0)) {
                              updateShelter.mutate({ shelterId: shelter.id, occupants });
                            }
                          }}
                          type="number"
                        />
                      </label>
                    )}
                  </div>
                  <p className="mt-2 text-sm">
                    Capacity: {shelter.capacity ?? "Not recorded"} · Current occupants: {shelter.current_occupants ?? 0}
                  </p>
                  {shelter.facilities && (
                    <p className="mt-1 text-xs text-slate-500">Facilities: {shelter.facilities}</p>
                  )}
                  {shelter.location_lat !== null && shelter.location_lon !== null && (
                    <a
                      className="mt-2 inline-block text-xs font-medium text-[var(--brand)] underline"
                      href={`https://www.openstreetmap.org/?mlat=${shelter.location_lat}&mlon=${shelter.location_lon}#map=16/${shelter.location_lat}/${shelter.location_lon}`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      View coordinates on OpenStreetMap
                    </a>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
              No active shelter locations have been entered.
            </p>
          )}
        </section>
      </div>

      {canManage && (
        <section className="surface p-5 sm:p-6">
          <h3 className="font-bold">Add a shelter location</h3>
          <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={submitShelter}>
            <label className="text-sm font-medium">
              Shelter name
              <input className="field mt-1" maxLength={255} name="name" required />
            </label>
            <label className="text-sm font-medium">
              Capacity
              <input className="field mt-1" min="0" name="capacity" type="number" />
            </label>
            <label className="text-sm font-medium">
              Latitude
              <input className="field mt-1" max="90" min="-90" name="location_lat" step="any" type="number" />
            </label>
            <label className="text-sm font-medium">
              Longitude
              <input className="field mt-1" max="180" min="-180" name="location_lon" step="any" type="number" />
            </label>
            <label className="text-sm font-medium lg:col-span-2">
              Address
              <input className="field mt-1" name="address" />
            </label>
            <label className="text-sm font-medium lg:col-span-2">
              Facilities (comma-separated)
              <input className="field mt-1" name="facilities" placeholder="Water, first aid, accessible entry…" />
            </label>
            {user?.role === "super_admin" && (
              <label className="text-sm font-medium lg:col-span-2">
                Village ID
                <input className="field mt-1" name="village_id" required />
              </label>
            )}
            <button className="button-primary sm:col-span-2 lg:col-span-4 lg:justify-self-start" disabled={createShelter.isPending} type="submit">
              {createShelter.isPending ? "Saving…" : "Add shelter"}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
