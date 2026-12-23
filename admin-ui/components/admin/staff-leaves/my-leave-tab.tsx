"use client";

import { useCallback, useState } from "react";
import { InfoNote } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/modal";
import { EmptyState, ErrorState, LoadingState, Pagination } from "@/components/ui/table-states";
import { getMyLeaveDashboard, listMyLeaves, type Leave } from "@/lib/api/staff-leaves";
import { jakartaDate } from "@/lib/jakarta-time";
import { dayCount, LEAVE_STATUSES } from "@/lib/staff-leave";
import { LeaveDetailModal } from "./leave-detail-modal";
import { LeaveRequestModal } from "./leave-request-modal";
import { leaveDates, LoadGate, SELECT_CLASS, StatCard, StatusBadge, useLoad } from "./leave-shared";

export function MyLeaveTab() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [requesting, setRequesting] = useState(false);
  const [open, setOpen] = useState<Leave | null>(null);

  const loadDashboard = useCallback(() => getMyLeaveDashboard(), []);
  const loadHistory = useCallback(
    () => listMyLeaves({ status, page, pageSize: 10 }),
    [status, page]
  );
  const dashboard = useLoad(loadDashboard, "Failed to load your leave");
  const history = useLoad(loadHistory, "Failed to load your leave history");

  function refresh() {
    dashboard.reload();
    history.reload();
  }

  const d = dashboard.data;

  return (
    <LoadGate loading={dashboard.loading && !d} error={dashboard.error} onRetry={refresh}>
      {d ? (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-sm text-muted">Annual leave {d.balance.year}</p>
            <SubmitButton type="button" onClick={() => setRequesting(true)}>
              <i className="fas fa-plus" aria-hidden />
              Request leave
            </SubmitButton>
          </div>

          {d.balance.isEntitlementSet ? (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <StatCard label="Available" value={d.balance.availableDays} hint="days you can request" />
              <StatCard label="Entitlement" value={d.balance.entitlementDays} />
              <StatCard label="Approved" value={d.balance.approvedDays} hint={`${d.balance.usedDays} already taken`} />
              <StatCard label="Pending" value={d.balance.pendingDays} />
              <StatCard label="Remaining" value={d.balance.remainingDays} hint="before pending requests" />
            </div>
          ) : (
            <InfoNote>
              Your annual leave entitlement for {d.balance.year} has not been set. Ask an admin before
              requesting annual, emergency or personal leave.
            </InfoNote>
          )}

          {d.todayLeave ? (
            <InfoNote>
              You are on leave today: {d.todayLeave.leaveTypeName}, {leaveDates(d.todayLeave)}.
            </InfoNote>
          ) : null}

          {d.upcomingLeaves.length > 0 ? (
            <div>
              <h3 className="text-sm font-bold text-fg mb-2">Upcoming leave</h3>
              <ul className="space-y-2">
                {d.upcomingLeaves.map((l) => (
                  <li key={l.id} className="text-sm text-muted bg-sidebar border border-border rounded-lg px-4 py-2">
                    <span className="text-fg font-medium">{leaveDates(l)}</span> · {l.leaveTypeName} ·{" "}
                    {dayCount(l.totalDays)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="text-sm font-bold text-fg">My requests</h3>
              <select
                aria-label="Status"
                className={SELECT_CLASS}
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {LEAVE_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="border border-border rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm text-muted">
                  <thead className="bg-sidebar text-xs uppercase font-bold">
                    <tr>
                      <th className="px-4 py-3">Dates</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Days</th>
                      <th className="px-4 py-3">Applied</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.loading ? (
                      <LoadingState colSpan={6} />
                    ) : history.error ? (
                      <ErrorState colSpan={6} message={history.error} onRetry={history.reload} />
                    ) : !history.data?.items.length ? (
                      <EmptyState colSpan={6} icon="fa-plane-departure" title="No leave requests" />
                    ) : (
                      history.data.items.map((l) => (
                        <tr key={l.id}>
                          <td className="px-4 py-3 text-fg">{leaveDates(l)}</td>
                          <td className="px-4 py-3">{l.leaveTypeName}</td>
                          <td className="px-4 py-3">{l.totalDays}</td>
                          <td className="px-4 py-3">{jakartaDate(l.appliedAt)}</td>
                          <td className="px-4 py-3">
                            <StatusBadge status={l.status} />
                            {l.status === "Rejected" && l.decisionComment ? (
                              <p className="text-xs text-danger mt-1 max-w-xs break-words">{l.decisionComment}</p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button type="button" onClick={() => setOpen(l)} className="text-accent-ink hover:underline">
                              View
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={page}
                totalPages={history.data?.totalPages ?? 1}
                totalItems={history.data?.totalCount ?? 0}
                loading={history.loading}
                onChange={setPage}
                label="requests"
              />
            </div>
          </div>
        </div>
      ) : null}

      {requesting ? <LeaveRequestModal onClose={() => setRequesting(false)} onSubmitted={refresh} /> : null}
      {open ? (
        <LeaveDetailModal leave={open} as="owner" onClose={() => setOpen(null)} onChanged={refresh} />
      ) : null}
    </LoadGate>
  );
}
