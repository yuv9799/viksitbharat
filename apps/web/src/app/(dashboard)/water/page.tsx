"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/authentication/auth-context";
import {
  waterService,
  type CreateWaterDevice,
  type CreateWaterReading,
  type WaterParameter,
  type WaterReading,
  type WaterStatus,
} from "@/services/water";

const staffRoles = new Set([
  "healthcare_worker",
  "asha_worker",
  "doctor",
  "village_administrator",
  "super_admin",
]);
const readerRoles = new Set([...staffRoles, "resident"]);
const parameters: Array<{ value: WaterParameter; label: string; unit: string }> = [
  { value: "ph", label: "pH", unit: "pH" },
  { value: "tds", label: "TDS", unit: "mg/L" },
  { value: "turbidity", label: "Turbidity", unit: "NTU" },
  { value: "temperature", label: "Temperature", unit: "°C" },
  { value: "arsenic", label: "Arsenic", unit: "mg/L" },
  { value: "fluoride", label: "Fluoride", unit: "mg/L" },
  { value: "nitrate", label: "Nitrate", unit: "mg/L" },
  { value: "coliform", label: "Coliform", unit: "CFU/100mL" },
  { value: "e_coli", label: "E. coli", unit: "CFU/100mL" },
];
const statuses: WaterStatus[] = [
  "unknown",
  "excellent",
  "good",
  "fair",
  "poor",
  "contaminated",
];

function optionalText(form: FormData, key: string): string | undefined {
  return String(form.get(key) ?? "").trim() || undefined;
}

function errorText(error: Error): string {
  return error instanceof ApiError
    ? error.message
    : "The service could not be reached. Check the API connection and try again.";
}

export default function WaterPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [deviceSkip, setDeviceSkip] = useState(0);
  const [readingSkip, setReadingSkip] = useState(0);
  const [notice, setNotice] = useState("");
  const canManage = staffRoles.has(user?.role ?? "");
  const canRead = readerRoles.has(user?.role ?? "");

  const devices = useQuery({
    queryKey: ["water", "devices", deviceSkip],
    queryFn: () => waterService.listDevices({ skip: deviceSkip, limit: 20 }),
    enabled: canRead,
  });
  const alerts = useQuery({
    queryKey: ["water", "alerts"],
    queryFn: () => waterService.listAlerts({ skip: 0, limit: 20 }),
    enabled: canRead,
  });
  const selectedDevice = devices.data?.items.find(
    (device) => device.id === selectedDeviceId,
  );
  const readings = useQuery({
    queryKey: ["water", "readings", selectedDeviceId, readingSkip],
    queryFn: () =>
      waterService.listReadings(selectedDeviceId, {
        skip: readingSkip,
        limit: 20,
      }),
    enabled: Boolean(selectedDeviceId),
  });

  const registerDevice = useMutation({
    mutationFn: waterService.registerDevice,
    onSuccess: async (device) => {
      setSelectedDeviceId(device.id);
      setReadingSkip(0);
      setNotice("Device registered. Its quality status remains unknown until staff record it.");
      await queryClient.invalidateQueries({ queryKey: ["water", "devices"] });
    },
  });
  const createReading = useMutation({
    mutationFn: waterService.createReading,
    onSuccess: async () => {
      setNotice("Manual water reading saved to device history.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["water", "readings"] }),
        queryClient.invalidateQueries({ queryKey: ["water", "devices"] }),
      ]);
    },
  });
  const updateStatus = useMutation({
    mutationFn: ({
      deviceId,
      status,
    }: {
      deviceId: string;
      status: WaterStatus;
    }) => waterService.updateStatus(deviceId, status),
    onSuccess: async () => {
      setNotice("Staff-entered quality status updated.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["water", "devices"] }),
        queryClient.invalidateQueries({ queryKey: ["water", "alerts"] }),
      ]);
    },
  });

  async function submitDevice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload: CreateWaterDevice = {
      device_id: String(form.get("device_id") ?? "").trim(),
      device_name: optionalText(form, "device_name"),
      device_type: optionalText(form, "device_type"),
      manufacturer: optionalText(form, "manufacturer"),
      model_number: optionalText(form, "model_number"),
      location_lat: optionalNumber(form, "location_lat"),
      location_lon: optionalNumber(form, "location_lon"),
      ...(user?.role === "super_admin"
        ? { village_id: optionalText(form, "village_id") }
        : {}),
    };
    await registerDevice.mutateAsync(payload);
    formElement.reset();
  }

  async function submitReading(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!selectedDevice) return;
    const parameter = String(form.get("parameter")) as WaterParameter;
    const payload: CreateWaterReading = {
      device_id: selectedDevice.id,
      parameter,
      value: Number(form.get("value")),
      unit: String(form.get("unit") ?? "").trim() || undefined,
      notes: optionalText(form, "notes"),
    };
    await createReading.mutateAsync(payload);
    formElement.reset();
  }

  if (!canRead) {
    return (
      <section className="surface p-6" role="alert">
        <h2 className="text-xl font-bold">JalRakshak workspace unavailable</h2>
        <p className="mt-2 text-sm text-slate-600">
          Water monitoring records are available to village residents and
          authorized staff. Access is enforced by the API as well as the interface.
        </p>
      </section>
    );
  }

  const latestValues = new Map<WaterParameter, WaterReading>();
  readings.data?.items.forEach((reading) => {
    if (!latestValues.has(reading.parameter)) {
      latestValues.set(reading.parameter, reading);
    }
  });

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-[#138808]">JalRakshak</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Village water monitoring
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Register monitoring locations and review staff-entered water readings.
          No devices are connected for live telemetry; quality statuses and
          contamination alerts are explicitly recorded by staff.
        </p>
      </section>

      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
          {notice}
        </p>
      )}
      {(registerDevice.error || createReading.error || updateStatus.error) && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {errorText(
            registerDevice.error ??
              createReading.error ??
              updateStatus.error ??
              new Error(),
          )}
        </p>
      )}

      {canManage && (
        <section className="surface p-5 sm:p-6">
          <h3 className="font-bold">Register a water monitoring location</h3>
          <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={submitDevice}>
            <label className="text-sm font-medium">
              Device identifier
              <input className="field mt-1" maxLength={100} name="device_id" required />
            </label>
            <label className="text-sm font-medium">
              Display name
              <input className="field mt-1" maxLength={255} name="device_name" />
            </label>
            <label className="text-sm font-medium">
              Device type / source
              <input className="field mt-1" maxLength={100} name="device_type" placeholder="Well, hand pump, test station…" />
            </label>
            <label className="text-sm font-medium">
              Manufacturer
              <input className="field mt-1" maxLength={255} name="manufacturer" />
            </label>
            <label className="text-sm font-medium">
              Model number
              <input className="field mt-1" maxLength={100} name="model_number" />
            </label>
            <label className="text-sm font-medium">
              Latitude
              <input className="field mt-1" max="90" min="-90" name="location_lat" step="any" type="number" />
            </label>
            <label className="text-sm font-medium">
              Longitude
              <input className="field mt-1" max="180" min="-180" name="location_lon" step="any" type="number" />
            </label>
            {user?.role === "super_admin" && (
              <label className="text-sm font-medium">
                Village ID
                <input className="field mt-1" name="village_id" required />
              </label>
            )}
            <button className="button-primary sm:col-span-2 lg:col-span-3 lg:justify-self-start" disabled={registerDevice.isPending} type="submit">
              {registerDevice.isPending ? "Registering…" : "Register device"}
            </button>
          </form>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <section className="surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold">Monitoring locations</h3>
              <p className="mt-1 text-sm text-slate-500">
                {devices.data ? `${devices.data.total} registered` : "Village devices"}
              </p>
            </div>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
              Page {deviceSkip / 20 + 1}
            </span>
          </div>
          {devices.error && (
            <p className="mt-3 text-sm text-red-700" role="alert">
              Devices could not be loaded: {errorText(devices.error)}
            </p>
          )}
          {devices.isPending ? (
            <p className="mt-4 text-sm text-slate-500" role="status">Loading devices…</p>
          ) : devices.data?.items.length ? (
            <div className="mt-4 space-y-2">
              {devices.data.items.map((device) => (
                <button
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    selectedDeviceId === device.id
                      ? "border-blue-300 bg-emerald-50"
                      : "border-slate-100 hover:border-slate-300"
                  }`}
                  key={device.id}
                  onClick={() => {
                    setSelectedDeviceId(device.id);
                    setReadingSkip(0);
                  }}
                  type="button"
                >
                  <span className="flex items-start justify-between gap-2">
                    <span>
                      <span className="block font-semibold">
                        {device.device_name || device.device_id}
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">
                        {device.device_type || "Monitoring location"} · ID {device.device_id}
                      </span>
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-700">
                      {device.status}
                    </span>
                  </span>
                </button>
              ))}
              <div className="flex items-center justify-between pt-2">
                <button
                  className="rounded-lg px-3 py-2 text-sm disabled:opacity-40"
                  disabled={deviceSkip === 0 || devices.isFetching}
                  onClick={() => setDeviceSkip((skip) => Math.max(0, skip - 20))}
                  type="button"
                >
                  Previous
                </button>
                <span className="text-xs text-slate-500">
                  Showing {deviceSkip + 1}–{deviceSkip + devices.data.items.length} of {devices.data.total}
                </span>
                <button
                  className="rounded-lg px-3 py-2 text-sm disabled:opacity-40"
                  disabled={deviceSkip + 20 >= devices.data.total || devices.isFetching}
                  onClick={() => setDeviceSkip((skip) => skip + 20)}
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          ) : devices.data ? (
            <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
              No water devices have been registered in this village.
            </p>
          ) : null}
        </section>

        <div className="space-y-5">
          <section className="surface p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-bold">
                  {selectedDevice?.device_name || selectedDevice?.device_id || "Device readings"}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedDevice ? `Manual history · ${selectedDevice.device_id}` : "Select a monitoring location"}
                </p>
              </div>
              {canManage && selectedDevice && (
                <label className="text-xs font-medium text-slate-600">
                  Staff-recorded status
                  <select
                    className="field mt-1 min-w-36"
                    disabled={updateStatus.isPending}
                    onChange={(event) =>
                      updateStatus.mutate({
                        deviceId: selectedDevice.id,
                        status: event.target.value as WaterStatus,
                      })
                    }
                    value={selectedDevice.status}
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {selectedDevice && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {(["ph", "tds", "turbidity"] as WaterParameter[]).map((parameter) => {
                  const reading = latestValues.get(parameter);
                  const definition = parameters.find((item) => item.value === parameter);
                  return (
                    <article className="rounded-xl border border-slate-100 p-4" key={parameter}>
                      <p className="text-xs text-slate-500">{definition?.label} · latest recorded</p>
                      <p className="mt-2 text-xl font-bold">
                        {reading ? `${reading.value} ${reading.unit ?? definition?.unit}` : "—"}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}

            {readings.error && (
              <p className="mt-3 text-sm text-red-700" role="alert">
                Readings could not be loaded: {errorText(readings.error)}
              </p>
            )}
            {readings.isPending && selectedDevice && (
              <p className="mt-4 text-sm text-slate-500" role="status">Loading reading history…</p>
            )}
            {readings.data?.items.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[32rem] text-left text-sm">
                  <thead className="border-b border-slate-100 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="pb-2 pr-3">Recorded</th>
                      <th className="pb-2 pr-3">Parameter</th>
                      <th className="pb-2 pr-3">Value</th>
                      <th className="pb-2">Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readings.data.items.map((reading) => (
                      <tr className="border-b border-slate-50" key={reading.id}>
                        <td className="py-3 pr-3">{new Date(reading.reading_date).toLocaleString()}</td>
                        <td className="py-3 pr-3">{parameters.find((item) => item.value === reading.parameter)?.label ?? reading.parameter}</td>
                        <td className="py-3 pr-3">{reading.value} {reading.unit}</td>
                        <td className="py-3">{reading.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex items-center justify-between pt-2">
                  <button
                    className="rounded-lg px-3 py-2 text-sm disabled:opacity-40"
                    disabled={readingSkip === 0 || readings.isFetching}
                    onClick={() => setReadingSkip((skip) => Math.max(0, skip - 20))}
                    type="button"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-slate-500">
                    Showing {readingSkip + 1}–{readingSkip + readings.data.items.length} of {readings.data.total}
                  </span>
                  <button
                    className="rounded-lg px-3 py-2 text-sm disabled:opacity-40"
                    disabled={readingSkip + 20 >= readings.data.total || readings.isFetching}
                    onClick={() => setReadingSkip((skip) => skip + 20)}
                    type="button"
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : !readings.isPending && selectedDevice ? (
              <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                No readings are recorded for this device.
              </p>
            ) : null}

            {canManage && selectedDevice && (
              <form className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2" onSubmit={submitReading}>
                <h4 className="font-semibold sm:col-span-2">Enter a manual reading</h4>
                <label className="text-sm font-medium">
                  Parameter
                  <select className="field mt-1" name="parameter">
                    {parameters.map((parameter) => (
                      <option key={parameter.value} value={parameter.value}>{parameter.label}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-medium">
                  Measured value
                  <input className="field mt-1" name="value" required step="any" type="number" />
                </label>
                <label className="text-sm font-medium">
                  Unit
                  <input className="field mt-1" name="unit" placeholder="Choose an appropriate unit" />
                </label>
                <label className="text-sm font-medium">
                  Notes
                  <input className="field mt-1" name="notes" />
                </label>
                <button className="button-primary sm:col-span-2 sm:justify-self-start" disabled={createReading.isPending} type="submit">
                  {createReading.isPending ? "Saving…" : "Save reading"}
                </button>
              </form>
            )}
          </section>

          <section className="surface p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold">Water quality alerts</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Devices explicitly marked poor or contaminated by staff
                </p>
              </div>
              <span className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-900">
                {alerts.data?.total ?? "—"}
              </span>
            </div>
            {alerts.error && (
              <p className="mt-3 text-sm text-red-700" role="alert">
                Alerts could not be loaded: {errorText(alerts.error)}
              </p>
            )}
            {alerts.isPending ? (
              <p className="mt-3 text-sm text-slate-500" role="status">Loading alerts…</p>
            ) : alerts.data?.items.length ? (
              <ul className="mt-3 divide-y divide-slate-100">
                {alerts.data.items.map((device) => (
                  <li className="flex flex-wrap justify-between gap-2 py-3 text-sm" key={device.id}>
                    <button
                      className="font-medium text-[var(--brand)] underline"
                      onClick={() => {
                        setSelectedDeviceId(device.id);
                        setReadingSkip(0);
                      }}
                      type="button"
                    >
                      {device.device_name || device.device_id}
                    </button>
                    <span className="font-semibold capitalize text-red-700">{device.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">No staff-entered water quality alerts.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function optionalNumber(form: FormData, key: string): number | undefined {
  const value = String(form.get(key) ?? "").trim();
  return value === "" ? undefined : Number(value);
}
