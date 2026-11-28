"use client";

import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/authentication/auth-context";
import { ApiError, type UserRole } from "@/lib/api";
import {
  adminService,
  type AdminUser,
  type AdminUserUpdate,
  type CreateAdminUser,
} from "@/services/admin";

const allRoles: UserRole[] = [
  "resident",
  "healthcare_worker",
  "asha_worker",
  "doctor",
  "teacher",
  "emergency_responder",
  "village_administrator",
  "super_admin",
];
const villageRoles: UserRole[] = [
  "resident",
  "healthcare_worker",
  "asha_worker",
  "doctor",
  "teacher",
  "emergency_responder",
];

function message(error: Error | null): string {
  if (!error) return "";
  return error instanceof ApiError
    ? error.message
    : "The request could not be completed. Check the API connection and try again.";
}

function roleName(role: UserRole): string {
  return role.replace(/_/g, " ");
}

export default function AdminUsersPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState("");
  const [skip, setSkip] = useState(0);
  const [notice, setNotice] = useState("");
  const pageSize = 25;
  const isSuperAdmin = user?.role === "super_admin";
  const assignableRoles = isSuperAdmin ? allRoles : villageRoles;

  const queryParams = {
    skip,
    limit: pageSize,
    search: search.trim() || undefined,
    role: roleFilter ? (roleFilter as UserRole) : undefined,
    is_active: activeFilter ? activeFilter === "true" : undefined,
    is_verified: verifiedFilter ? verifiedFilter === "true" : undefined,
  };
  const users = useQuery({
    queryKey: ["admin", "users", queryParams],
    queryFn: () => adminService.listUsers(queryParams),
  });
  const villages = useQuery({
    queryKey: ["admin", "villages", "all"],
    queryFn: () => adminService.listVillages({ skip: 0, limit: 100 }),
  });
  const refreshAdminData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
    ]);
  };
  const createUser = useMutation({
    mutationFn: adminService.createUser,
    onSuccess: async () => {
      setNotice("Account created.");
      await refreshAdminData();
    },
  });
  const updateUser = useMutation({
    mutationFn: ({ id, data }: { id: string; data: AdminUserUpdate }) =>
      adminService.updateUser(id, data),
    onSuccess: async () => {
      setNotice("Account changes saved.");
      await refreshAdminData();
    },
  });
  const deactivateUser = useMutation({
    mutationFn: adminService.deactivateUser,
    onSuccess: async () => {
      setNotice("Account deactivated. Its service history was retained.");
      await refreshAdminData();
    },
  });

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const villageId = String(form.get("village_id") ?? "").trim();
    const householdId = String(form.get("household_id") ?? "").trim();
    const payload: CreateAdminUser = {
      email: String(form.get("email") ?? "").trim(),
      full_name: String(form.get("full_name") ?? "").trim(),
      password: String(form.get("password") ?? ""),
      role: String(form.get("role")) as UserRole,
      phone_number: String(form.get("phone_number") ?? "").trim() || undefined,
      ...(isSuperAdmin && villageId ? { village_id: villageId } : {}),
      ...(householdId ? { household_id: householdId } : {}),
    };
    await createUser.mutateAsync(payload);
    formElement.reset();
  }

  async function submitUpdate(event: FormEvent<HTMLFormElement>, account: AdminUser) {
    event.preventDefault();
    setNotice("");
    const form = new FormData(event.currentTarget);
    const villageId = String(form.get("village_id") ?? "").trim();
    const householdId = String(form.get("household_id") ?? "").trim();
    const payload: AdminUserUpdate = {
      email: String(form.get("email") ?? "").trim(),
      full_name: String(form.get("full_name") ?? "").trim(),
      phone_number: String(form.get("phone_number") ?? "").trim() || null,
      role: String(form.get("role")) as UserRole,
      is_active: form.get("is_active") === "true",
      ...(isSuperAdmin
        ? {
            village_id: villageId || null,
            household_id: householdId || null,
          }
        : {}),
    };
    await updateUser.mutateAsync({ id: account.id, data: payload });
  }

  const mutationError =
    createUser.error ?? updateUser.error ?? deactivateUser.error;

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-[#138808]">Administration</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          User management
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Search and manage accounts in your authorized scope. Village
          administrators cannot manage administrator accounts or grant
          platform-wide roles.
        </p>
      </section>

      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
          {notice}
        </p>
      )}
      {mutationError && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
          {message(mutationError)}
        </p>
      )}

      <section className="surface p-5 sm:p-6">
        <h3 className="font-bold">Create account</h3>
        <form className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" onSubmit={submitCreate}>
          <label className="text-sm font-medium">
            Full name
            <input autoComplete="name" className="field mt-1" maxLength={255} name="full_name" required />
          </label>
          <label className="text-sm font-medium">
            Email
            <input autoComplete="email" className="field mt-1" maxLength={255} name="email" required type="email" />
          </label>
          <label className="text-sm font-medium">
            Temporary password
            <input autoComplete="new-password" className="field mt-1" minLength={8} name="password" required type="password" />
          </label>
          <label className="text-sm font-medium">
            Phone (optional)
            <input autoComplete="tel" className="field mt-1" maxLength={20} name="phone_number" type="tel" />
          </label>
          <label className="text-sm font-medium">
            Role
            <select className="field mt-1" defaultValue="resident" name="role">
              {assignableRoles.map((option) => (
                <option key={option} value={option}>{roleName(option)}</option>
              ))}
            </select>
          </label>
          {isSuperAdmin && (
            <label className="text-sm font-medium">
              Village
              <select className="field mt-1" defaultValue="" name="village_id">
                <option value="">Unassigned</option>
                {villages.data?.map((village) => (
                  <option key={village.id} value={village.id}>{village.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="text-sm font-medium sm:col-span-2 xl:col-span-3">
            Household ID (optional)
            <input className="field mt-1" name="household_id" placeholder="Assign only when the household is known" />
          </label>
          <div className="sm:col-span-2 xl:col-span-3">
            <button className="button-primary" disabled={createUser.isPending} type="submit">
              {createUser.isPending ? "Creating…" : "Create account"}
            </button>
          </div>
        </form>
      </section>

      <section className="surface p-5 sm:p-6">
        <div>
          <h3 className="font-bold">Accounts</h3>
          <p className="mt-1 text-sm text-slate-500">
            Email and phone are available only to authorized administrators.
          </p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm font-medium">
            Search
            <input
              className="field mt-1"
              onChange={(event) => {
                setSearch(event.target.value);
                setSkip(0);
              }}
              placeholder="Name, email, phone or user ID"
              value={search}
            />
          </label>
          <label className="text-sm font-medium">
            Role
            <select className="field mt-1" onChange={(event) => { setRoleFilter(event.target.value); setSkip(0); }} value={roleFilter}>
              <option value="">All roles</option>
              {allRoles.map((option) => <option key={option} value={option}>{roleName(option)}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">
            Account status
            <select className="field mt-1" onChange={(event) => { setActiveFilter(event.target.value); setSkip(0); }} value={activeFilter}>
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            Verification
            <select className="field mt-1" onChange={(event) => { setVerifiedFilter(event.target.value); setSkip(0); }} value={verifiedFilter}>
              <option value="">All</option>
              <option value="true">Verified</option>
              <option value="false">Unverified</option>
            </select>
          </label>
        </div>

        {users.isPending ? (
          <p className="py-10 text-center text-sm text-slate-500" role="status">Loading accounts…</p>
        ) : users.error ? (
          <p className="my-5 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">
            {message(users.error)}
          </p>
        ) : users.data?.length ? (
          <>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[60rem] text-left text-sm">
                <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="pb-3 pr-4 font-semibold">Account</th>
                    <th className="pb-3 pr-4 font-semibold">Role</th>
                    <th className="pb-3 pr-4 font-semibold">Village</th>
                    <th className="pb-3 pr-4 font-semibold">Status</th>
                    <th className="pb-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.data.map((account) => {
                    const canManageAccount =
                      isSuperAdmin ||
                      !["village_administrator", "super_admin"].includes(account.role);
                    return (
                      <tr key={account.id}>
                        <td className="max-w-72 py-4 pr-4">
                          <p className="font-semibold">{account.full_name}</p>
                          <p className="mt-1 break-all text-xs text-slate-500">{account.email}</p>
                          <p className="mt-1 font-mono text-[0.68rem] text-slate-400">{account.id}</p>
                        </td>
                        <td className="py-4 pr-4 capitalize">{roleName(account.role)}</td>
                        <td className="py-4 pr-4 font-mono text-xs">{account.village_id?.slice(0, 8) ?? "Unassigned"}</td>
                        <td className="py-4 pr-4">
                          <span className={account.is_active ? "text-emerald-700" : "text-slate-500"}>
                            {account.is_active ? "Active" : "Inactive"}
                          </span>
                          <span className="mt-1 block text-xs text-slate-500">
                            {account.is_verified ? "Verified" : "Unverified"}
                          </span>
                        </td>
                        <td className="py-4">
                          {canManageAccount ? (
                            <details>
                              <summary className="cursor-pointer font-semibold text-[var(--brand)]">Edit account</summary>
                              <form className="mt-3 grid min-w-72 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3" onSubmit={(event) => submitUpdate(event, account)}>
                                <label className="text-xs font-medium">
                                  Full name
                                  <input className="field mt-1" defaultValue={account.full_name} maxLength={255} name="full_name" required />
                                </label>
                                <label className="text-xs font-medium">
                                  Email
                                  <input className="field mt-1" defaultValue={account.email} maxLength={255} name="email" required type="email" />
                                </label>
                                <label className="text-xs font-medium">
                                  Phone
                                  <input className="field mt-1" defaultValue={account.phone_number ?? ""} maxLength={20} name="phone_number" />
                                </label>
                                <label className="text-xs font-medium">
                                  Role
                                  <select className="field mt-1" defaultValue={account.role} name="role">
                                    {assignableRoles.map((option) => <option key={option} value={option}>{roleName(option)}</option>)}
                                  </select>
                                </label>
                                {isSuperAdmin && (
                                  <label className="text-xs font-medium">
                                    Village
                                    <select className="field mt-1" defaultValue={account.village_id ?? ""} name="village_id">
                                      <option value="">Unassigned</option>
                                      {villages.data?.map((village) => <option key={village.id} value={village.id}>{village.name}</option>)}
                                    </select>
                                  </label>
                                )}
                                {isSuperAdmin && (
                                  <label className="text-xs font-medium">
                                    Household ID
                                    <input className="field mt-1" defaultValue={account.household_id ?? ""} name="household_id" />
                                  </label>
                                )}
                                <label className="text-xs font-medium">
                                  Account status
                                  <select className="field mt-1" defaultValue={String(account.is_active)} name="is_active">
                                    <option value="true">Active</option>
                                    <option value="false">Inactive</option>
                                  </select>
                                </label>
                                <button className="button-primary" disabled={updateUser.isPending} type="submit">
                                  Save changes
                                </button>
                              </form>
                            </details>
                          ) : (
                            <span className="text-xs text-slate-500">Restricted account</span>
                          )}
                          {isSuperAdmin && account.is_active && account.id !== user?.id && (
                            <button
                              className="mt-2 block text-xs font-semibold text-red-700 hover:underline"
                              disabled={deactivateUser.isPending}
                              onClick={() => {
                                if (window.confirm(`Deactivate ${account.full_name}? Existing service records will be retained.`)) {
                                  deactivateUser.mutate(account.id);
                                }
                              }}
                              type="button"
                            >
                              Deactivate account
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-slate-500">Showing {skip + 1}–{skip + users.data.length}</span>
              <div className="flex gap-2">
                <button className="button-secondary" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - pageSize))} type="button">Previous</button>
                <button className="button-secondary" disabled={users.data.length < pageSize} onClick={() => setSkip(skip + pageSize)} type="button">Next</button>
              </div>
            </div>
          </>
        ) : (
          <p className="my-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-7 text-center text-sm text-slate-500">
            No accounts match these filters.
          </p>
        )}
      </section>
    </div>
  );
}
