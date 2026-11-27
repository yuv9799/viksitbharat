"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/authentication/auth-context";
import { ApiError } from "@/lib/api";
import { adminService } from "@/services/admin";

function message(error: Error): string {
  return error instanceof ApiError
    ? error.message
    : "Audit history could not be loaded. Check the API connection and try again.";
}

export default function AdminAuditLogsPage() {
  const { user } = useAuth();
  const [action, setAction] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [result, setResult] = useState<"" | "success" | "failure">("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [skip, setSkip] = useState(0);
  const limit = 50;
  const params = {
    action: action.trim() || undefined,
    resource_type: resourceType || undefined,
    result: result || undefined,
    start: start ? new Date(start).toISOString() : undefined,
    end: end ? new Date(end).toISOString() : undefined,
    skip,
    limit,
  };
  const logs = useQuery({
    queryKey: ["admin", "audit-logs", params],
    queryFn: () => adminService.listAuditLogs(params),
  });

  function resetPage(update: () => void) {
    update();
    setSkip(0);
  }

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm font-medium text-[#138808]">Administration</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Audit logs
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Successful account and village administration changes are recorded
          with actor, resource, time and result. Request bodies, passwords and
          tokens are never stored in these entries.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {user?.role === "super_admin"
            ? "Global administrative history"
            : "History limited to your assigned village"}
        </p>
      </section>

      <section className="surface p-5 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <label className="text-sm font-medium">
            Action
            <input
              className="field mt-1"
              onChange={(event) => resetPage(() => setAction(event.target.value))}
              placeholder="e.g. account.updated"
              value={action}
            />
          </label>
          <label className="text-sm font-medium">
            Module
            <select
              className="field mt-1"
              onChange={(event) => resetPage(() => setResourceType(event.target.value))}
              value={resourceType}
            >
              <option value="">All resources</option>
              <option value="user">User accounts</option>
              <option value="village">Villages</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            Result
            <select
              className="field mt-1"
              onChange={(event) => resetPage(() => setResult(event.target.value as "" | "success" | "failure"))}
              value={result}
            >
              <option value="">All results</option>
              <option value="success">Success</option>
              <option value="failure">Failure</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            From
            <input
              className="field mt-1"
              onChange={(event) => resetPage(() => setStart(event.target.value))}
              type="datetime-local"
              value={start}
            />
          </label>
          <label className="text-sm font-medium">
            To
            <input
              className="field mt-1"
              onChange={(event) => resetPage(() => setEnd(event.target.value))}
              type="datetime-local"
              value={end}
            />
          </label>
        </div>

        {logs.isPending ? (
          <p className="py-10 text-center text-sm text-slate-500" role="status">Loading audit history…</p>
        ) : logs.error ? (
          <p className="my-5 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">
            {message(logs.error)}
            <button className="ml-3 font-semibold underline" onClick={() => logs.refetch()} type="button">Try again</button>
          </p>
        ) : logs.data?.items.length ? (
          <>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[55rem] text-left text-sm">
                <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="pb-3 pr-4 font-semibold">Timestamp</th>
                    <th className="pb-3 pr-4 font-semibold">Actor ID</th>
                    <th className="pb-3 pr-4 font-semibold">Action</th>
                    <th className="pb-3 pr-4 font-semibold">Resource</th>
                    <th className="pb-3 pr-4 font-semibold">Result</th>
                    <th className="pb-3 font-semibold">Recorded details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.data.items.map((entry) => (
                    <tr key={entry.id}>
                      <td className="whitespace-nowrap py-3 pr-4 text-slate-600">
                        {new Date(entry.created_at).toLocaleString()}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs">
                        {entry.actor_user_id?.slice(0, 8) ?? "System"}…
                      </td>
                      <td className="py-3 pr-4 font-medium">{entry.action}</td>
                      <td className="py-3 pr-4">
                        <span className="capitalize">{entry.resource_type}</span>
                        <span className="mt-1 block font-mono text-xs text-slate-500">
                          {entry.resource_id?.slice(0, 12) ?? "—"}
                        </span>
                      </td>
                      <td className="py-3 pr-4 capitalize">{entry.result}</td>
                      <td className="max-w-64 break-words py-3 text-xs text-slate-600">
                        {Object.entries(entry.details)
                          .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : String(value)}`)
                          .join("; ") || "No additional details"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-slate-500">
                {logs.data.total ? `${skip + 1}–${skip + logs.data.items.length} of ${logs.data.total}` : "No records"}
              </span>
              <div className="flex gap-2">
                <button className="button-secondary" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - limit))} type="button">Previous</button>
                <button className="button-secondary" disabled={skip + limit >= logs.data.total} onClick={() => setSkip(skip + limit)} type="button">Next</button>
              </div>
            </div>
          </>
        ) : (
          <p className="my-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-7 text-center text-sm text-slate-500">
            No administrative actions match these filters.
          </p>
        )}
      </section>
    </div>
  );
}
