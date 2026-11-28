"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useMemo, useState } from "react";
import { ApiError, type CreateHealthScreening } from "@/lib/api";
import { useAuth } from "@/features/authentication/auth-context";
import { healthService } from "@/services/health";

const roleCanScreen = new Set([
  "healthcare_worker",
  "asha_worker",
  "doctor",
  "village_administrator",
  "super_admin",
]);

function optionalNumber(form: FormData, key: string): number | undefined {
  const value = String(form.get(key) ?? "").trim();
  return value === "" ? undefined : Number(value);
}

function errorText(error: Error): string {
  return error instanceof ApiError
    ? error.message
    : "The service could not be reached. Check the API connection and try again.";
}

function displayAge(resident: {
  age: number | null;
  date_of_birth: string | null;
}): number | null {
  if (resident.age !== null) return resident.age;
  if (!resident.date_of_birth) return null;
  const birthDate = new Date(resident.date_of_birth);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  if (
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() &&
      today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export default function HealthPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [residentSearch, setResidentSearch] = useState("");
  const [residentPage, setResidentPage] = useState(0);
  const [selectedResident, setSelectedResident] = useState("");
  const [success, setSuccess] = useState("");
  const canScreen = roleCanScreen.has(user?.role ?? "");

  const residents = useQuery({
    queryKey: ["health", "residents", user?.village_id, residentSearch, residentPage],
    queryFn: () =>
      healthService.listResidents({
        village_id: user?.village_id ?? undefined,
        search: residentSearch.trim() || undefined,
        skip: residentPage * 20,
        limit: 20,
      }),
  });
  const selectedResidentProfile = useMemo(
    () => residents.data?.items.find((resident) => resident.id === selectedResident),
    [residents.data, selectedResident],
  );
  const history = useQuery({
    queryKey: ["health", "screenings", selectedResident],
    queryFn: () =>
      healthService.listScreenings({
        resident_id: selectedResident,
        skip: 0,
        limit: 20,
      }),
    enabled: Boolean(selectedResident),
  });

  const createScreening = useMutation({
    mutationFn: healthService.createScreening,
    onSuccess: async () => {
      setSuccess("Screening saved to the resident's health history.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["health", "screenings"] }),
        queryClient.invalidateQueries({ queryKey: ["health", "village-stats"] }),
      ]);
    },
  });

  async function submitScreening(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccess("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!selectedResident) return;
    const payload: CreateHealthScreening = {
      resident_id: selectedResident,
      screening_status: String(form.get("screening_status")) as CreateHealthScreening["screening_status"],
      risk_level: String(form.get("risk_level")) as CreateHealthScreening["risk_level"],
      temperature: optionalNumber(form, "temperature"),
      blood_pressure_systolic: optionalNumber(form, "blood_pressure_systolic"),
      blood_pressure_diastolic: optionalNumber(form, "blood_pressure_diastolic"),
      heart_rate: optionalNumber(form, "heart_rate"),
      oxygen_saturation: optionalNumber(form, "oxygen_saturation"),
      weight: optionalNumber(form, "weight"),
      height: optionalNumber(form, "height"),
      symptoms_reported: String(form.get("symptoms_reported") ?? "").trim() || undefined,
      diagnosis_notes: String(form.get("diagnosis_notes") ?? "").trim() || undefined,
      referred_to: String(form.get("referred_to") ?? "").trim() || undefined,
    };
    await createScreening.mutateAsync(payload);
    formElement.reset();
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-[#138808]">Health services</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            AI Health Guardian
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            Resident profiles and staff-recorded screening history. Risk levels are
            selected by the health worker; this workspace does not diagnose or
            predict illness.
          </p>
        </div>
        <div className="rounded-full border border-blue-100 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-blue-900">
          Connected to the village health API
        </div>
      </section>

      {residents.error && (
        <section className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
          Resident profiles could not be loaded: {errorText(residents.error)}
          <button className="ml-3 font-semibold underline" onClick={() => residents.refetch()}>
            Try again
          </button>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <section className="surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold">Resident profiles</h3>
              <p className="mt-1 text-sm text-slate-500">
                {residents.data
                  ? `${residents.data.total} active profile${residents.data.total === 1 ? "" : "s"}`
                  : "Profiles available to your account"}
              </p>
            </div>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              Page {residentPage + 1}
            </span>
          </div>
          <label className="mt-5 block text-sm font-medium">
            Search residents
            <input
              className="field mt-2"
              onChange={(event) => {
                setResidentSearch(event.target.value);
                setResidentPage(0);
              }}
              placeholder="Search by first or last name"
              value={residentSearch}
            />
          </label>

          {residents.isPending ? (
            <div className="mt-5 space-y-3" role="status" aria-label="Loading residents">
              {[1, 2, 3].map((item) => (
                <div className="h-16 animate-pulse rounded-xl bg-slate-100" key={item} />
              ))}
            </div>
          ) : residents.data?.items.length ? (
            <div className="mt-4 space-y-2">
              {residents.data.items.map((resident) => {
                const active = selectedResident === resident.id;
                const age = displayAge(resident);
                return (
                  <button
                    key={resident.id}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-blue-300 bg-emerald-50"
                        : "border-slate-100 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                    onClick={() => setSelectedResident(resident.id)}
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#fff1e2] text-sm font-bold text-[#8b4b00]">
                      {resident.first_name[0]}
                      {resident.last_name?.[0] ?? ""}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {resident.first_name} {resident.last_name ?? ""}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {resident.gender.replace(/_/g, " ")}
                        {age !== null ? ` · ${age} years` : ""}
                        {resident.blood_group ? ` · ${resident.blood_group}` : ""}
                      </span>
                    </span>
                    {active && <span className="text-xs font-semibold text-[var(--brand)]">Selected</span>}
                  </button>
                );
              })}
              <div className="flex items-center justify-between pt-2">
                <button
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  disabled={residentPage === 0 || residents.isFetching}
                  onClick={() => setResidentPage((page) => page - 1)}
                >
                  Previous
                </button>
                <span className="text-xs text-slate-500">
                  Showing {residentPage * 20 + 1}–{residentPage * 20 + residents.data.items.length} of {residents.data.total}
                </span>
                <button
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                  disabled={
                    (residentPage + 1) * 20 >= residents.data.total ||
                    residents.isFetching
                  }
                  onClick={() => setResidentPage((page) => page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          ) : residents.data ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
              <p className="font-semibold">No resident profiles found</p>
              <p className="mt-2 text-sm leading-5 text-slate-500">
                There are no matching profiles in the API for your access scope.
                Ask your village administrator to verify resident and village
                records.
              </p>
            </div>
          ) : null}
        </section>

        <section className="surface p-5 sm:p-6">
          <div>
            <h3 className="font-bold">Screening record</h3>
            <p className="mt-1 text-sm text-slate-500">
              {selectedResidentProfile
                ? `Record a screening for ${selectedResidentProfile.first_name} ${selectedResidentProfile.last_name ?? ""}`
                : "Select a resident profile to view or record a screening"}
            </p>
          </div>

          {selectedResident && history.error && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">
              Screening history could not be loaded: {errorText(history.error)}
            </p>
          )}

          {selectedResident && (
            <div className="mt-4">
              <h4 className="text-sm font-semibold">Recent history</h4>
              {history.isPending ? (
                <p className="py-4 text-sm text-slate-500" role="status">
                  Loading history…
                </p>
              ) : history.data?.items.length ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[30rem] text-left text-sm">
                    <thead className="border-b border-slate-100 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="pb-2 pr-3 font-semibold">Date</th>
                        <th className="pb-2 pr-3 font-semibold">Risk</th>
                        <th className="pb-2 pr-3 font-semibold">Vitals</th>
                        <th className="pb-2 font-semibold">Follow-up</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.data.items.map((record) => (
                        <tr key={record.id}>
                          <td className="py-3 pr-3 text-slate-600">
                            {new Date(record.screened_at).toLocaleDateString()}
                          </td>
                          <td className="py-3 pr-3 capitalize">{record.risk_level}</td>
                          <td className="py-3 pr-3 text-xs text-slate-600">
                            {record.temperature != null ? `${record.temperature}°C` : "—"}
                            {record.heart_rate != null ? ` · ${record.heart_rate} bpm` : ""}
                            {record.bmi != null ? ` · BMI ${record.bmi}` : ""}
                          </td>
                          <td className="py-3 capitalize text-slate-600">
                            {record.screening_status.replace(/_/g, " ")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                  No screening history is available for this resident.
                </p>
              )}
            </div>
          )}

          {canScreen ? (
            selectedResident ? (
              <form className="mt-6 border-t border-slate-100 pt-5" onSubmit={submitScreening}>
                <h4 className="font-semibold">Add screening</h4>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Enter only measurements taken by authorized health staff.
                  Values are stored with the account that records this visit.
                </p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">
                    Clinician-assigned risk
                    <select className="field mt-2" name="risk_level">
                      <option value="low">Low</option>
                      <option value="moderate">Moderate</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Screening status
                    <select className="field mt-2" name="screening_status">
                      <option value="completed">Completed</option>
                      <option value="pending">Pending</option>
                      <option value="referral">Referral</option>
                      <option value="high_risk">High risk</option>
                      <option value="escalated">Escalated</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium">
                    Temperature (°C)
                    <input className="field mt-2" max="45" min="30" name="temperature" step="0.1" type="number" />
                  </label>
                  <label className="text-sm font-medium">
                    Heart rate (bpm)
                    <input className="field mt-2" max="250" min="20" name="heart_rate" type="number" />
                  </label>
                  <label className="text-sm font-medium">
                    Blood pressure (systolic)
                    <input className="field mt-2" max="300" min="50" name="blood_pressure_systolic" type="number" />
                  </label>
                  <label className="text-sm font-medium">
                    Blood pressure (diastolic)
                    <input className="field mt-2" max="200" min="30" name="blood_pressure_diastolic" type="number" />
                  </label>
                  <label className="text-sm font-medium">
                    Oxygen saturation (%)
                    <input className="field mt-2" max="100" min="0" name="oxygen_saturation" step="0.1" type="number" />
                  </label>
                  <label className="text-sm font-medium">
                    Weight (kg)
                    <input className="field mt-2" max="500" min="0.1" name="weight" step="0.1" type="number" />
                  </label>
                  <label className="text-sm font-medium">
                    Height (cm)
                    <input className="field mt-2" max="300" min="0.1" name="height" step="0.1" type="number" />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    Symptoms reported
                    <textarea className="field mt-2 min-h-20" maxLength={4000} name="symptoms_reported" />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    Clinical notes
                    <textarea className="field mt-2 min-h-20" maxLength={4000} name="diagnosis_notes" />
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">
                    Referral destination <span className="font-normal text-slate-500">(optional)</span>
                    <input className="field mt-2" maxLength={255} name="referred_to" />
                  </label>
                </div>
                {createScreening.error && (
                  <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">
                    Screening was not saved: {errorText(createScreening.error)}
                  </p>
                )}
                {success && (
                  <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
                    {success}
                  </p>
                )}
                <div className="mt-5 flex justify-end">
                  <button className="button-primary" disabled={createScreening.isPending} type="submit">
                    {createScreening.isPending ? "Saving…" : "Save screening"}
                  </button>
                </div>
              </form>
            ) : null
          ) : (
            <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900">
              Screening entry is restricted to authorized health workers. You can
              view profiles and history permitted for your account.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
