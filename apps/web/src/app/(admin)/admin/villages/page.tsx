"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/authentication/auth-context";
import {
  adminService,
  type AdminVillage,
  type CreateAdminVillage,
} from "@/services/admin";

const villageTypes = ["rural", "tribal", "coastal", "mountain", "peri_urban"];

function message(error: Error | null): string {
  if (!error) return "";
  return error instanceof ApiError
    ? error.message
    : "The request could not be completed. Check the API connection and try again.";
}

function villagePayload(form: FormData): CreateAdminVillage {
  const optional = (field: string) =>
    String(form.get(field) ?? "").trim() || undefined;
  const population = String(form.get("total_population") ?? "").trim();
  return {
    name: String(form.get("name") ?? "").trim(),
    type: String(form.get("type") ?? "rural"),
    state: optional("state"),
    district: optional("district"),
    block: optional("block"),
    panchayat: optional("panchayat"),
    pincode: optional("pincode"),
    total_population: population ? Number(population) : 0,
  };
}

export default function AdminVillagesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const isSuperAdmin = user?.role === "super_admin";
  const villages = useQuery({
    queryKey: ["admin", "villages"],
    queryFn: () => adminService.listVillages({ skip: 0, limit: 100 }),
  });
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "villages"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
    ]);
  };
  const create = useMutation({
    mutationFn: adminService.createVillage,
    onSuccess: async () => {
      setNotice("Village created.");
      await refresh();
    },
  });
  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: CreateAdminVillage }) =>
      adminService.updateVillage(id, data),
    onSuccess: async () => {
      setNotice("Village details updated.");
      await refresh();
    },
  });
  const deactivate = useMutation({
    mutationFn: adminService.deactivateVillage,
    onSuccess: async () => {
      setNotice("Village deactivated. Historical records remain stored.");
      await refresh();
    },
  });

  function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    create.mutate(villagePayload(new FormData(formElement)), {
      onSuccess: () => formElement.reset(),
    });
  }

  function submitUpdate(event: FormEvent<HTMLFormElement>, village: AdminVillage) {
    event.preventDefault();
    setNotice("");
    update.mutate({
      id: village.id,
      data: villagePayload(new FormData(event.currentTarget)),
    });
  }

  const mutationError = create.error ?? update.error ?? deactivate.error;

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-[#138808]">Administration</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Village management
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Village administrators can view only their assigned village.
          Super-administrators can create and update village records.
        </p>
      </section>

      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">{notice}</p>
      )}
      {mutationError && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{message(mutationError)}</p>
      )}

      {isSuperAdmin && (
        <section className="surface p-5 sm:p-6">
          <h3 className="font-bold">Register a village</h3>
          <form className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" onSubmit={submitCreate}>
            <label className="text-sm font-medium">
              Village name
              <input className="field mt-1" maxLength={255} name="name" required />
            </label>
            <label className="text-sm font-medium">
              Type
              <select className="field mt-1" name="type">
                {villageTypes.map((type) => <option key={type} value={type}>{type.replace(/_/g, " ")}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium">
              State
              <input className="field mt-1" maxLength={100} name="state" />
            </label>
            <label className="text-sm font-medium">
              District
              <input className="field mt-1" maxLength={100} name="district" />
            </label>
            <label className="text-sm font-medium">
              Block
              <input className="field mt-1" maxLength={100} name="block" />
            </label>
            <label className="text-sm font-medium">
              Panchayat
              <input className="field mt-1" maxLength={100} name="panchayat" />
            </label>
            <label className="text-sm font-medium">
              PIN code
              <input className="field mt-1" maxLength={10} name="pincode" />
            </label>
            <label className="text-sm font-medium">
              Population
              <input className="field mt-1" min={0} name="total_population" type="number" />
            </label>
            <div className="flex items-end">
              <button className="button-primary" disabled={create.isPending} type="submit">
                {create.isPending ? "Saving…" : "Create village"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="surface p-5 sm:p-6">
        <h3 className="font-bold">Villages in scope</h3>
        {villages.isPending ? (
          <p className="py-10 text-center text-sm text-slate-500" role="status">Loading villages…</p>
        ) : villages.error ? (
          <p className="my-5 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{message(villages.error)}</p>
        ) : villages.data?.length ? (
          <div className="mt-4 space-y-3">
            {villages.data.map((village) => (
              <article className="rounded-xl border border-slate-100 p-4" key={village.id}>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <h4 className="font-semibold">{village.name}</h4>
                    <p className="mt-1 text-sm capitalize text-slate-500">
                      {village.type.replace(/_/g, " ")}
                      {[village.block, village.district, village.state].filter(Boolean).length
                        ? ` · ${[village.block, village.district, village.state].filter(Boolean).join(", ")}`
                        : ""}
                    </p>
                    <p className="mt-1 font-mono text-xs text-slate-400">{village.id}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      Population {village.total_population.toLocaleString()} ·{" "}
                      {village.is_active ? "Active" : "Inactive"}
                    </p>
                  </div>
                  {isSuperAdmin && (
                    <div className="flex gap-3">
                      <details>
                        <summary className="cursor-pointer text-sm font-semibold text-[var(--brand)]">Edit</summary>
                        <form className="mt-3 grid min-w-64 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3 sm:min-w-80" onSubmit={(event) => submitUpdate(event, village)}>
                          <label className="text-xs font-medium">
                            Name
                            <input className="field mt-1" defaultValue={village.name} maxLength={255} name="name" required />
                          </label>
                          <label className="text-xs font-medium">
                            Type
                            <select className="field mt-1" defaultValue={village.type} name="type">
                              {villageTypes.map((type) => <option key={type} value={type}>{type.replace(/_/g, " ")}</option>)}
                            </select>
                          </label>
                          {(["state", "district", "block", "panchayat", "pincode"] as const).map((field) => (
                            <label className="text-xs font-medium" key={field}>
                              {field[0].toUpperCase() + field.slice(1)}
                              <input className="field mt-1" defaultValue={village[field] ?? ""} name={field} />
                            </label>
                          ))}
                          <label className="text-xs font-medium">
                            Population
                            <input className="field mt-1" defaultValue={village.total_population} min={0} name="total_population" type="number" />
                          </label>
                          <button className="button-primary" disabled={update.isPending} type="submit">Save changes</button>
                        </form>
                      </details>
                      {village.is_active && (
                        <button
                          className="text-sm font-semibold text-red-700 hover:underline"
                          disabled={deactivate.isPending}
                          onClick={() => {
                            if (window.confirm(`Deactivate ${village.name}? Historical records will be retained.`)) {
                              deactivate.mutate(village.id);
                            }
                          }}
                          type="button"
                        >
                          Deactivate
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="my-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-7 text-center text-sm text-slate-500">
            No villages are assigned to your account.
          </p>
        )}
      </section>
    </div>
  );
}
