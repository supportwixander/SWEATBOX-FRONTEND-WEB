"use client";

import { useCallback, useState } from "react";
import { EmptyState, ErrorState, LoadingState, Pagination } from "@/components/ui/table-states";
import { useToast } from "@/components/ui/toast";
import { errorMessageOf } from "@/lib/api/http";
import { listLeaves, listLeaveTypes, type Leave, type LeaveFilters } from "@/lib/api/staff-leaves";
import { downloadXlsx } from "@/lib/export";
import { jakartaDate } from "@/lib/jakarta-time";
import { LEAVE_STATUSES, leaveExportRows } from "@/lib/staff-leave";
import { LeaveDetailModal } from "./leave-detail-modal";
import { BranchSelect, leaveDates, SELECT_CLASS, StatusBadge, useLoad } from "./leave-shared";

export function LeaveApprovalsTab() {
  const toast = useToast();
  const [filters, setFilters] = useState<LeaveFilters>({ status: "Pending" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Leave | null>(null);
  const [exporting, setExporting] = useState(false);

  const loadTypes = useCallback(() => listLeaveTypes(true), []);
  const loadRequests = useCallback(() => listLeaves({ ...filters, page, pageSize: 20 }), [filters, page]);
  const types = useLoad(loadTypes, "Failed to load leave types");
  const requests = useLoad(loadRequests, "Failed to load leave requests");

  function filter(change: LeaveFilters) {
    setFilters((f) => ({ ...f, ...change }));
    setPage(1);
  }

  async function exportAll() {
    setExporting(true);
    try {
      const items: Leave[] = [];
      for (let p = 1; ; p++) {
        const next = await listLeaves({ ...filters, page: p, pageSize: 200 });
        items.push(...next.items);
        if (p >= next.totalPages) break;
      }
      if (await downloadXlsx(leaveExportRows(items), "staff-leave-requests.xlsx")) toast.success("Requests exported.");
      else toast.error("Could not export the requests");
    } catch (err) {
      toast.error("Could not export the requests", errorMessageOf(err, "Please try again."));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Search staff"
          placeholder="Search staff…"
          className={SELECT_CLASS}
          value={filters.search ?? ""}
          onChange={(e) => filter({ search: e.target.value })}
        />
        <BranchSelect value={filters.branchId ?? ""} onChange={(branchId) => filter({ branchId })} />
        <select
          aria-label="Leave type"
          className={SELECT_CLASS}
          value={filters.leaveType ?? ""}
          onChange={(e) => filter({ leaveType: e.target.value })}
        >
          <option value="">All types</option>
          {(types.data ?? []).map((t) => (
            <option key={t.code} value={t.code}>
              {t.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Status"
          className={SELECT_CLASS}
          value={filters.status ?? ""}
          onChange={(e) => filter({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          {LEAVE_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          aria-label="From date"
          className={SELECT_CLASS}
          value={filters.from ?? ""}
          onChange={(e) => filter({ from: e.target.value })}
        />
        <input
          type="date"
          aria-label="To date"
          className={SELECT_CLASS}
          value={filters.to ?? ""}
          onChange={(e) => filter({ to: e.target.value })}
        />
        <button
          type="button"
          onClick={() => void exportAll()}
          disabled={exporting || !requests.data?.totalCount}
          className="bg-sidebar border border-border text-fg px-4 py-2 rounded-lg text-sm hover:bg-fg/5 disabled:opacity-50 sm:ml-auto"
        >
          <i className="fas fa-file-export mr-2" aria-hidden />
          Export
        </button>
      </div>

      <div className="border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm text-muted">
            <thead className="bg-sidebar text-xs uppercase font-bold">
              <tr>
                <th className="px-4 py-3">Staff</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Applied</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {requests.loading ? (
                <LoadingState colSpan={8} />
              ) : requests.error ? (
                <ErrorState colSpan={8} message={requests.error} onRetry={requests.reload} />
              ) : !requests.data?.items.length ? (
                <EmptyState
                  colSpan={8}
                  icon="fa-plane-departure"
                  title={filters.status === "Pending" ? "No requests waiting for approval" : "No leave requests found"}
                />
              ) : (
                requests.data.items.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-bold text-fg">{l.staffName}</td>
                    <td className="px-4 py-3">{l.branchName || "-"}</td>
                    <td className="px-4 py-3">
                      {l.leaveTypeName}
                      {l.hasAttachment ? (
                        <i className="fas fa-paperclip ml-2 text-xs" role="img" aria-label="Has an attachment" />
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-fg">{leaveDates(l)}</td>
                    <td className="px-4 py-3">{l.totalDays}</td>
                    <td className="px-4 py-3">{jakartaDate(l.appliedAt)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={l.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setOpen(l)} className="text-accent-ink hover:underline">
                        {l.status === "Pending" ? "Review" : "View"}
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
          totalPages={requests.data?.totalPages ?? 1}
          totalItems={requests.data?.totalCount ?? 0}
          loading={requests.loading}
          onChange={setPage}
          label="requests"
        />
      </div>

      {open ? (
        <LeaveDetailModal leave={open} as="manager" onClose={() => setOpen(null)} onChanged={requests.reload} />
      ) : null}
    </div>
  );
}
