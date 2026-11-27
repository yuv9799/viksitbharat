"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/authentication/auth-context";
import {
  safetyService,
  type CreateEmergencyContact,
  type CreateIncident,
  type IncidentStatus,
} from "@/services/safety";

const responderRoles = new Set([
  "emergency_responder",
  "village_administrator",
  "super_admin",
]);
const nextStatuses: Record<IncidentStatus, IncidentStatus[]> = {
  active: ["acknowledged", "resolved"],
  acknowledged: ["responding", "resolved"],
  responding: ["resolved"],
  resolved: ["closed"],
  closed: [],
};

function optionalNumber(form: FormData, key: string): number | undefined {
  const value = String(form.get(key) ?? "").trim();
  return value === "" ? undefined : Number(value);
}

function optionalText(form: FormData, key: string): string | undefined {
  return String(form.get(key) ?? "").trim() || undefined;
}

function errorText(error: Error): string {
  return error instanceof ApiError
    ? error.message
    : "The service could not be reached. Check the API connection and try again.";
}

export default function WomenSafetyPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isResident = user?.role === "resident";
  const canRespond = responderRoles.has(user?.role ?? "");
  const canAccess = isResident || canRespond;
  const [selectedResidentId, setSelectedResidentId] = useState("");
  const [notice, setNotice] = useState("");

  const residents = useQuery({
    queryKey: ["safety", "residents"],
    queryFn: safetyService.listResidents,
    enabled: isResident,
  });
  const incidents = useQuery({
    queryKey: ["safety", "incidents", user?.role],
    queryFn: () =>
      safetyService.listIncidents({ active_only: false, skip: 0, limit: 50 }),
    enabled: canAccess,
  });
  const selectedResident = residents.data?.items.find(
    (resident) => resident.id === selectedResidentId,
  );
  const contacts = useQuery({
    queryKey: ["safety", "contacts", selectedResidentId],
    queryFn: () => safetyService.listContacts(selectedResidentId),
    enabled: Boolean(selectedResidentId && isResident),
  });

  const activateSos = useMutation({
    mutationFn: safetyService.createIncident,
    onSuccess: async () => {
      setNotice("SOS incident submitted to the village incident queue.");
      await queryClient.invalidateQueries({ queryKey: ["safety", "incidents"] });
    },
  });
  const addContact = useMutation({
    mutationFn: safetyService.createContact,
    onSuccess: async () => {
      setNotice("Emergency contact saved.");
      await queryClient.invalidateQueries({ queryKey: ["safety", "contacts"] });
    },
  });
  const deactivateContact = useMutation({
    mutationFn: safetyService.deactivateContact,
    onSuccess: async () => {
      setNotice("Emergency contact removed.");
      await queryClient.invalidateQueries({ queryKey: ["safety", "contacts"] });
    },
  });
  const updateStatus = useMutation({
    mutationFn: ({
      incidentId,
      status,
    }: {
      incidentId: string;
      status: IncidentStatus;
    }) => safetyService.updateIncidentStatus(incidentId, status),
    onSuccess: async () => {
      setNotice("Incident status updated.");
      await queryClient.invalidateQueries({ queryKey: ["safety", "incidents"] });
    },
  });

  async function submitSos(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!selectedResident) return;
    const payload: CreateIncident = {
      resident_id: selectedResident.id,
      incident_type: "sos",
      title: optionalText(form, "title") ?? "SOS assistance requested",
      description: optionalText(form, "description"),
      location_lat: optionalNumber(form, "location_lat"),
      location_lon: optionalNumber(form, "location_lon"),
    };
    await activateSos.mutateAsync(payload);
    formElement.reset();
  }

  async function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!selectedResident) return;
    const payload: CreateEmergencyContact = {
      resident_id: selectedResident.id,
      contact_name: String(form.get("contact_name") ?? "").trim(),
      contact_phone: String(form.get("contact_phone") ?? "").trim(),
      contact_relationship: optionalText(form, "contact_relationship"),
      is_primary: form.get("is_primary") === "on",
    };
    await addContact.mutateAsync(payload);
    formElement.reset();
  }

  const mutationError =
    activateSos.error ??
    addContact.error ??
    deactivateContact.error ??
    updateStatus.error;

  if (!canAccess) {
    return (
      <section className="surface p-6" role="alert">
        <h2 className="text-xl font-bold">NariSuraksha workspace unavailable</h2>
        <p className="mt-2 text-sm text-slate-600">
          Incident actions are available to residents and authorized emergency
          responders. The API also enforces village and household access.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-[#138808]">NariSuraksha</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Personal safety &amp; emergency response
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Manage household emergency contacts and submit an SOS incident.
          Responders can review incidents and update their status. No SMS, phone
          call or external dispatch service is connected; creating an incident
          does not automatically contact emergency services.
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
      {residents.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          Household residents could not be loaded: {errorText(residents.error)}
        </p>
      )}

      {isResident && (
        <section className="surface p-5 sm:p-6">
          <label className="block text-sm font-medium">
            Select a household member
            <select
              className="field mt-2 max-w-xl"
              onChange={(event) => setSelectedResidentId(event.target.value)}
              value={selectedResidentId}
            >
              <option value="">Select a resident profile</option>
              {residents.data?.items.map((resident) => (
                <option key={resident.id} value={resident.id}>
                  {resident.first_name} {resident.last_name ?? ""}
                </option>
              ))}
            </select>
          </label>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        {isResident && (
          <div className="space-y-5">
            {selectedResident && (
              <>
                <section className="surface border-l-4 border-l-red-600 p-5 sm:p-6">
                  <h3 className="font-bold">Request emergency assistance</h3>
                  <p className="mt-1 text-sm leading-5 text-slate-600">
                    This creates a record for the village responder queue. If
                    there is immediate danger, contact local emergency services
                    directly.
                  </p>
                  <form className="mt-4 space-y-3" onSubmit={submitSos}>
                    <label className="block text-sm font-medium">
                      Short description
                      <input className="field mt-1" maxLength={255} name="title" placeholder="SOS assistance requested" />
                    </label>
                    <label className="block text-sm font-medium">
                      Additional details
                      <textarea className="field mt-1 min-h-20" name="description" />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-medium">
                        Latitude (optional)
                        <input className="field mt-1" max="90" min="-90" name="location_lat" step="any" type="number" />
                      </label>
                      <label className="text-sm font-medium">
                        Longitude (optional)
                        <input className="field mt-1" max="180" min="-180" name="location_lon" step="any" type="number" />
                      </label>
                    </div>
                    <button className="rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50" disabled={activateSos.isPending} type="submit">
                      {activateSos.isPending ? "Submitting…" : "Submit SOS request"}
                    </button>
                  </form>
                </section>

                <section className="surface p-5 sm:p-6">
                  <h3 className="font-bold">Emergency contacts</h3>
                  {contacts.error && (
                    <p className="mt-3 text-sm text-red-700" role="alert">
                      Contacts could not be loaded: {errorText(contacts.error)}
                    </p>
                  )}
                  {contacts.isPending ? (
                    <p className="mt-3 text-sm text-slate-500" role="status">Loading contacts…</p>
                  ) : contacts.data?.items.length ? (
                    <ul className="mt-3 divide-y divide-slate-100">
                      {contacts.data.items.map((contact) => (
                        <li className="flex items-center justify-between gap-3 py-3" key={contact.id}>
                          <span>
                            <span className="block text-sm font-medium">
                              {contact.contact_name}{contact.is_primary ? " · Primary" : ""}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {contact.contact_phone}{contact.contact_relationship ? ` · ${contact.contact_relationship}` : ""}
                            </span>
                          </span>
                          <button
                            className="text-xs font-medium text-red-700 underline"
                            disabled={deactivateContact.isPending}
                            onClick={() => deactivateContact.mutate(contact.id)}
                            type="button"
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500">No emergency contacts are recorded.</p>
                  )}
                  <form className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2" onSubmit={submitContact}>
                    <label className="text-sm font-medium">
                      Contact name
                      <input className="field mt-1" maxLength={255} name="contact_name" required />
                    </label>
                    <label className="text-sm font-medium">
                      Phone number
                      <input className="field mt-1" maxLength={20} name="contact_phone" required type="tel" />
                    </label>
                    <label className="text-sm font-medium">
                      Relationship
                      <input className="field mt-1" maxLength={100} name="contact_relationship" />
                    </label>
                    <label className="flex items-center gap-2 self-end pb-3 text-sm">
                      <input name="is_primary" type="checkbox" />
                      Primary contact
                    </label>
                    <button className="button-primary sm:col-span-2 sm:justify-self-start" disabled={addContact.isPending} type="submit">
                      {addContact.isPending ? "Saving…" : "Save emergency contact"}
                    </button>
                  </form>
                </section>
              </>
            )}
          </div>
        )}

        <section className={`surface p-5 sm:p-6 ${isResident ? "" : "xl:col-span-2"}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold">{canRespond ? "Responder incident queue" : "Household incident history"}</h3>
              <p className="mt-1 text-sm text-slate-500">
                Persisted incident records · {incidents.data?.total ?? "—"}
              </p>
            </div>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
              {incidents.data?.items.filter((incident) => incident.is_active).length ?? "—"} active
            </span>
          </div>
          {incidents.error && (
            <p className="mt-3 text-sm text-red-700" role="alert">
              Incidents could not be loaded: {errorText(incidents.error)}
            </p>
          )}
          {incidents.isPending ? (
            <p className="mt-4 text-sm text-slate-500" role="status">Loading incident records…</p>
          ) : incidents.data?.items.length ? (
            <div className="mt-4 space-y-3">
              {incidents.data.items.map((incident) => (
                <article className="rounded-xl border border-slate-100 p-4" key={incident.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{incident.title}</p>
                      <p className="mt-1 text-xs capitalize text-slate-500">
                        {incident.incident_type} · {new Date(incident.reported_at).toLocaleString()}
                      </p>
                      {incident.description && (
                        <p className="mt-2 text-sm text-slate-600">{incident.description}</p>
                      )}
                      <p className="mt-2 text-xs text-slate-500">
                        Resident {incident.resident_id.slice(0, 8)}…
                        {incident.location_lat !== null && incident.location_lon !== null
                          ? ` · ${incident.location_lat}, ${incident.location_lon}`
                          : ""}
                      </p>
                      {!incident.emergency_contacts_notified && (
                        <p className="mt-2 text-xs font-medium text-amber-800">
                          Contacts have not been notified by an external service.
                        </p>
                      )}
                    </div>
                    {canRespond ? (
                      <label className="text-xs font-medium text-slate-600">
                        Status
                        <select
                          className="field mt-1 min-w-36"
                          disabled={updateStatus.isPending || nextStatuses[incident.status].length === 0}
                          onChange={(event) =>
                            updateStatus.mutate({
                              incidentId: incident.id,
                              status: event.target.value as IncidentStatus,
                            })
                          }
                          value={incident.status}
                        >
                          <option value={incident.status}>{incident.status.replace(/_/g, " ")}</option>
                          {nextStatuses[incident.status].map((next) => (
                            <option key={next} value={next}>{next.replace(/_/g, " ")}</option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs capitalize text-slate-700">
                        {incident.status}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
              No emergency incidents have been recorded in this access scope.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
