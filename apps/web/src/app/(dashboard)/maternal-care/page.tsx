"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/authentication/auth-context";
import { maternalService, type CreateMaternalCheckup } from "@/services/maternal";

const staffRoles = new Set([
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

function optionalText(form: FormData, key: string): string | undefined {
  return String(form.get(key) ?? "").trim() || undefined;
}

function errorText(error: Error): string {
  return error instanceof ApiError
    ? error.message
    : "The service could not be reached. Check the API connection and try again.";
}

function localDate(): string {
  const today = new Date();
  const offset = today.getTimezoneOffset() * 60_000;
  return new Date(today.getTime() - offset).toISOString().slice(0, 10);
}

export default function MaternalCarePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [residentSearch, setResidentSearch] = useState("");
  const [selectedResident, setSelectedResident] = useState("");
  const [notice, setNotice] = useState("");
  const canManage = staffRoles.has(user?.role ?? "");
  const canAccess = canManage || user?.role === "resident";

  const residents = useQuery({
    queryKey: ["maternal", "residents", user?.village_id, residentSearch],
    queryFn: () =>
      maternalService.listResidents({
        village_id: user?.village_id ?? undefined,
        search: residentSearch.trim() || undefined,
        skip: 0,
        limit: 50,
      }),
    enabled: canAccess,
  });
  const selectedProfile = residents.data?.items.find(
    (resident) => resident.id === selectedResident,
  );
  const checkups = useQuery({
    queryKey: ["maternal", "checkups", selectedResident],
    queryFn: () =>
      maternalService.listCheckups({
        resident_id: selectedResident,
        skip: 0,
        limit: 20,
      }),
    enabled: Boolean(selectedResident),
  });
  const vaccinations = useQuery({
    queryKey: ["maternal", "vaccinations", selectedResident],
    queryFn: () =>
      maternalService.listVaccinations({
        resident_id: selectedResident,
        skip: 0,
        limit: 20,
      }),
    enabled: Boolean(selectedResident),
  });

  const createCheckup = useMutation({
    mutationFn: maternalService.createCheckup,
    onSuccess: async () => {
      setNotice("Maternal visit saved to the resident's history.");
      await queryClient.invalidateQueries({ queryKey: ["maternal", "checkups"] });
    },
  });
  const createVaccination = useMutation({
    mutationFn: maternalService.createVaccination,
    onSuccess: async () => {
      setNotice("Vaccination record saved.");
      await queryClient.invalidateQueries({ queryKey: ["maternal", "vaccinations"] });
    },
  });
  const updateFollowUp = useMutation({
    mutationFn: ({
      id,
      completed,
    }: {
      id: string;
      completed: boolean;
    }) =>
      maternalService.updateFollowUp(id, { follow_up_completed: completed }),
    onSuccess: async () => {
      setNotice("Follow-up status updated.");
      await queryClient.invalidateQueries({ queryKey: ["maternal", "checkups"] });
    },
  });

  async function submitCheckup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!selectedResident) return;
    const payload: CreateMaternalCheckup = {
      resident_id: selectedResident,
      pregnancy_status: String(form.get("pregnancy_status")) as CreateMaternalCheckup["pregnancy_status"],
      current_trimester: String(form.get("current_trimester")) as CreateMaternalCheckup["current_trimester"],
      visit_type: String(form.get("visit_type")) as CreateMaternalCheckup["visit_type"],
      visit_date: String(form.get("visit_date")),
      last_menstrual_period: optionalText(form, "last_menstrual_period"),
      estimated_date_of_delivery: optionalText(form, "estimated_date_of_delivery"),
      gestational_age_weeks: optionalNumber(form, "gestational_age_weeks"),
      weight_mother: optionalNumber(form, "weight_mother"),
      blood_pressure_systolic: optionalNumber(form, "blood_pressure_systolic"),
      blood_pressure_diastolic: optionalNumber(form, "blood_pressure_diastolic"),
      hemoglobin: optionalNumber(form, "hemoglobin"),
      urine_protein: optionalText(form, "urine_protein"),
      tetanus_toxoid: form.get("tetanus_toxoid") === "on",
      iron_folic_acid_supplements: optionalNumber(form, "iron_folic_acid_supplements"),
      calcium_supplements: optionalNumber(form, "calcium_supplements"),
      high_risk_flags: form.getAll("high_risk_flags").map(String),
      high_risk_flag_details: optionalText(form, "high_risk_flag_details"),
      referred_to: optionalText(form, "referred_to"),
      follow_up_date: optionalText(form, "follow_up_date"),
    };
    await createCheckup.mutateAsync(payload);
    formElement.reset();
  }

  async function submitVaccination(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!selectedResident) return;
    await createVaccination.mutateAsync({
      resident_id: selectedResident,
      vaccine_name: String(form.get("vaccine_name") ?? "").trim(),
      batch_number: optionalText(form, "batch_number"),
      dose_number: optionalNumber(form, "dose_number"),
      administered_on: String(form.get("administered_on")),
      next_due_date: optionalText(form, "next_due_date"),
    });
    formElement.reset();
  }

  if (!canAccess) {
    return (
      <section className="surface p-6" role="alert">
        <h2 className="text-xl font-bold">Maternal-care workspace unavailable</h2>
        <p className="mt-2 text-sm text-slate-600">
          This workspace is available to authorized health staff. Access is
          enforced by the API as well as the interface.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-[#138808]">Mother &amp; Child Care</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Maternal care
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Record antenatal visits, follow-up appointments and vaccinations for
          residents in your village. This workspace stores staff-entered records;
          it does not provide diagnoses or predicted outcomes.
        </p>
      </section>

      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
          {notice}
        </p>
      )}
      {(createCheckup.error || createVaccination.error || updateFollowUp.error) && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {errorText(
            createCheckup.error ??
              createVaccination.error ??
              updateFollowUp.error ??
              new Error(),
          )}
        </p>
      )}

      <section className="surface p-5 sm:p-6">
        <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
          <label className="text-sm font-medium">
            Find a resident
            <input
              className="field mt-2"
              onChange={(event) => {
                setResidentSearch(event.target.value);
                setSelectedResident("");
              }}
              placeholder="Search by name"
              value={residentSearch}
            />
          </label>
          <label className="text-sm font-medium">
            Resident profile
            <select
              className="field mt-2"
              onChange={(event) => setSelectedResident(event.target.value)}
              value={selectedResident}
            >
              <option value="">Select a resident</option>
              {residents.data?.items
                .filter((resident) => resident.gender === "female")
                .map((resident) => (
                  <option key={resident.id} value={resident.id}>
                    {resident.first_name} {resident.last_name ?? ""}
                  </option>
                ))}
            </select>
          </label>
        </div>
        {residents.isPending && (
          <p className="mt-3 text-sm text-slate-500" role="status">
            Loading resident profiles…
          </p>
        )}
        {residents.error && (
          <p className="mt-3 text-sm text-red-700" role="alert">
            Resident profiles could not be loaded: {errorText(residents.error)}
          </p>
        )}
      </section>

      {selectedProfile ? (
        <div className={`grid gap-5 ${canManage ? "xl:grid-cols-2" : ""}`}>
          {canManage && (
          <section className="surface p-5 sm:p-6">
            <h3 className="font-bold">Maternal registration &amp; checkup</h3>
            <p className="mt-1 text-sm text-slate-500">
              {selectedProfile.first_name} {selectedProfile.last_name ?? ""}
            </p>
            <form className="mt-5 space-y-4" onSubmit={submitCheckup}>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  Pregnancy status
                  <select className="field mt-1" name="pregnancy_status">
                    <option value="pregnant">Pregnant</option>
                    <option value="not_pregnant">Not pregnant</option>
                    <option value="delivered">Delivered</option>
                    <option value="miscarried">Miscarried</option>
                    <option value="terminated">Terminated</option>
                  </select>
                </label>
                <label className="text-sm font-medium">
                  Trimester
                  <select className="field mt-1" name="current_trimester">
                    <option value="first">First</option>
                    <option value="second">Second</option>
                    <option value="third">Third</option>
                  </select>
                </label>
                <label className="text-sm font-medium">
                  Visit type
                  <select className="field mt-1" name="visit_type">
                    <option value="registration">Registration</option>
                    <option value="first_trimester_check">First trimester check</option>
                    <option value="second_trimester_check">Second trimester check</option>
                    <option value="third_trimester_check">Third trimester check</option>
                    <option value="last_month_check">Last month check</option>
                    <option value="delivery_plan">Delivery plan</option>
                  </select>
                </label>
                <label className="text-sm font-medium">
                  Visit date
                  <input className="field mt-1" defaultValue={localDate()} name="visit_date" required type="date" />
                </label>
                <label className="text-sm font-medium">
                  Last menstrual period
                  <input className="field mt-1" name="last_menstrual_period" type="date" />
                </label>
                <label className="text-sm font-medium">
                  Estimated delivery date
                  <input className="field mt-1" name="estimated_date_of_delivery" type="date" />
                </label>
                <label className="text-sm font-medium">
                  Gestational age (weeks)
                  <input className="field mt-1" min="0" max="45" name="gestational_age_weeks" type="number" />
                </label>
                <label className="text-sm font-medium">
                  Mother&apos;s weight (kg)
                  <input className="field mt-1" min="1" step="0.1" name="weight_mother" type="number" />
                </label>
                <label className="text-sm font-medium">
                  Systolic blood pressure
                  <input className="field mt-1" min="40" max="300" name="blood_pressure_systolic" type="number" />
                </label>
                <label className="text-sm font-medium">
                  Diastolic blood pressure
                  <input className="field mt-1" min="20" max="200" name="blood_pressure_diastolic" type="number" />
                </label>
                <label className="text-sm font-medium">
                  Hemoglobin (g/dL)
                  <input className="field mt-1" min="0.1" max="30" step="0.1" name="hemoglobin" type="number" />
                </label>
                <label className="text-sm font-medium">
                  Urine protein
                  <input className="field mt-1" maxLength={50} name="urine_protein" />
                </label>
              </div>
              <fieldset>
                <legend className="text-sm font-medium">Recorded risk factors</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {[
                    ["anemia", "Anemia"],
                    ["hypertension", "Hypertension"],
                    ["diabetes", "Diabetes"],
                    ["multiple_pregnancy", "Multiple pregnancy"],
                    ["previous_c_section", "Previous C-section"],
                    ["other", "Other"],
                  ].map(([value, label]) => (
                    <label className="flex items-center gap-2 text-sm text-slate-700" key={value}>
                      <input name="high_risk_flags" type="checkbox" value={value} />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  Follow-up date
                  <input className="field mt-1" name="follow_up_date" type="date" />
                </label>
                <label className="text-sm font-medium">
                  Referral destination
                  <input className="field mt-1" maxLength={255} name="referred_to" />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input name="tetanus_toxoid" type="checkbox" />
                Tetanus toxoid administered
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  Iron/folic acid supplements
                  <input className="field mt-1" min="0" name="iron_folic_acid_supplements" type="number" />
                </label>
                <label className="text-sm font-medium">
                  Calcium supplements
                  <input className="field mt-1" min="0" name="calcium_supplements" type="number" />
                </label>
              </div>
              <label className="block text-sm font-medium">
                Risk-factor notes
                <textarea className="field mt-1 min-h-20" name="high_risk_flag_details" />
              </label>
              <button className="button-primary" disabled={createCheckup.isPending} type="submit">
                {createCheckup.isPending ? "Saving…" : "Save maternal visit"}
              </button>
            </form>
          </section>
          )}

          <div className="space-y-5">
            <section className="surface p-5 sm:p-6">
              <h3 className="font-bold">Visit history &amp; appointments</h3>
              {checkups.error && (
                <p className="mt-3 text-sm text-red-700" role="alert">
                  History could not be loaded: {errorText(checkups.error)}
                </p>
              )}
              {checkups.isPending ? (
                <p className="mt-3 text-sm text-slate-500" role="status">Loading visits…</p>
              ) : checkups.data?.items.length ? (
                <div className="mt-4 space-y-3">
                  {checkups.data.items.map((visit) => (
                    <article className="rounded-xl border border-slate-100 p-4" key={visit.id}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">{visit.visit_date} · {visit.visit_type.replace(/_/g, " ")}</p>
                          <p className="mt-1 text-sm text-slate-500">
                            {visit.pregnancy_status.replace(/_/g, " ")} · {visit.current_trimester} trimester
                            {visit.high_risk_flags.length ? ` · ${visit.high_risk_flags.join(", ")}` : ""}
                          </p>
                        </div>
                        {canManage && visit.follow_up_date && (
                          <button
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:opacity-50"
                            disabled={updateFollowUp.isPending}
                            onClick={() => updateFollowUp.mutate({ id: visit.id, completed: !visit.follow_up_completed })}
                            type="button"
                          >
                            {visit.follow_up_completed ? "Follow-up complete" : `Follow-up ${visit.follow_up_date}`}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                  No maternal visits recorded for this resident.
                </p>
              )}
            </section>

            <section className="surface p-5 sm:p-6">
              <h3 className="font-bold">Vaccination record</h3>
              {vaccinations.error && (
                <p className="mt-3 text-sm text-red-700" role="alert">
                  Vaccination history could not be loaded: {errorText(vaccinations.error)}
                </p>
              )}
              {vaccinations.data?.items.length ? (
                <ul className="mt-3 divide-y divide-slate-100">
                  {vaccinations.data.items.map((record) => (
                    <li className="flex flex-wrap justify-between gap-2 py-3 text-sm" key={record.id}>
                      <span className="font-medium">{record.vaccine_name}{record.dose_number ? ` · dose ${record.dose_number}` : ""}</span>
                      <span className="text-slate-500">
                        {record.administered_on}{record.next_due_date ? ` · due ${record.next_due_date}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : !vaccinations.isPending ? (
                <p className="mt-3 text-sm text-slate-500">No vaccinations recorded.</p>
              ) : (
                <p className="mt-3 text-sm text-slate-500" role="status">Loading vaccinations…</p>
              )}
              {canManage && <form className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2" onSubmit={submitVaccination}>
                <label className="text-sm font-medium">
                  Vaccine
                  <input className="field mt-1" maxLength={255} name="vaccine_name" required />
                </label>
                <label className="text-sm font-medium">
                  Dose number
                  <input className="field mt-1" min="1" name="dose_number" type="number" />
                </label>
                <label className="text-sm font-medium">
                  Administered on
                  <input className="field mt-1" defaultValue={localDate()} name="administered_on" required type="date" />
                </label>
                <label className="text-sm font-medium">
                  Next due date
                  <input className="field mt-1" name="next_due_date" type="date" />
                </label>
                <label className="text-sm font-medium sm:col-span-2">
                  Batch number (optional)
                  <input className="field mt-1" maxLength={100} name="batch_number" />
                </label>
                <button className="button-primary sm:col-span-2 sm:justify-self-start" disabled={createVaccination.isPending} type="submit">
                  {createVaccination.isPending ? "Saving…" : "Save vaccination"}
                </button>
              </form>}
            </section>
          </div>
        </div>
      ) : (
        <section className="surface p-6 text-sm text-slate-600">
          Select an active female resident profile to view maternal records or
          record a visit.
        </section>
      )}
    </div>
  );
}
