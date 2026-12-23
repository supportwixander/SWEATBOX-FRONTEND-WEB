"use client";

import { useCallback, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { getLeaveReport, type LeaveReport, type LeaveReportRow } from "@/lib/api/staff-leaves";
import { downloadXlsx } from "@/lib/export";
import { BranchSelect, LoadGate, SELECT_CLASS, StatCard, useLoad, YearSelect } from "./leave-shared";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function staffRows(report: LeaveReport): (string | number)[][] {
  return [
    ["Staff", "Branch", "Requests", "Approved Days", "Entitlement", "Remaining", "Utilization %"],
    ...report.byStaff.map((s) => [
      s.staffName,
      s.branchName,
      s.requests,
      s.approvedDays,
      s.isEntitlementSet ? s.entitlementDays : "Not set",
      s.isEntitlementSet ? s.remainingDays : "",
      s.isEntitlementSet ? s.utilizationPercent : "",
    ]),
  ];
}

export function LeaveReportsTab() {
  const toast = useToast();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState("");
  const [branchId, setBranchId] = useState("");

  const load = useCallback(() => getLeaveReport(year, month, branchId), [year, month, branchId]);
  const { data, error, loading, reload } = useLoad(load, "Failed to load the leave report");

  async function exportReport(report: LeaveReport) {
    const section = (title: string, rows: LeaveReportRow[]) => [
      [],
      [title, "Requests", "Approved Days"],
      ...rows.map((r) => [r.label, r.requests, r.approvedDays]),
    ];
    const ok = await downloadXlsx(
      [
        ...staffRows(report),
        ...section("Branch", report.byBranch),
        ...section("Status", report.byStatus),
        ...section("Leave type", report.byType),
        ...section(`Month (${report.year})`, report.byMonth),
      ],
      `staff-leave-report-${year}${month ? `-${month.padStart(2, "0")}` : ""}.xlsx`
    );
    if (ok) toast.success("Report exported.");
    else toast.error("Could not export the report");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <YearSelect value={year} onChange={setYear} />
        <select aria-label="Month" className={SELECT_CLASS} value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="">Whole year</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>
        <BranchSelect value={branchId} onChange={setBranchId} />
        <button
          type="button"
          disabled={!data || loading}
          onClick={() => data && void exportReport(data)}
          className="bg-sidebar border border-border text-fg px-4 py-2 rounded-lg text-sm hover:bg-fg/5 disabled:opacity-50 sm:ml-auto"
        >
          <i className="fas fa-file-export mr-2" aria-hidden />
          Export
        </button>
      </div>

      <LoadGate loading={loading} error={error} onRetry={reload}>
        {data ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard label="Requests" value={data.totalRequests} />
              <StatCard label="Approved days" value={data.totalApprovedDays} />
              <StatCard label="Pending" value={data.byStatus.find((x) => x.key === "Pending")?.requests ?? 0} />
              <StatCard label="Rejected" value={data.byStatus.find((x) => x.key === "Rejected")?.requests ?? 0} />
            </div>

            <div className="border border-border rounded-xl overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm text-muted">
                <thead className="bg-sidebar text-xs uppercase font-bold">
                  <tr>
                    <th className="px-4 py-3">Staff</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3 text-right">Requests</th>
                    <th className="px-4 py-3 text-right">Approved days</th>
                    <th className="px-4 py-3 text-right">Annual remaining</th>
                    <th className="px-4 py-3 text-right">Annual used</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.byStaff.map((s) => (
                    <tr key={s.staffId}>
                      <td className="px-4 py-3 font-bold text-fg">{s.staffName}</td>
                      <td className="px-4 py-3">{s.branchName}</td>
                      <td className="px-4 py-3 text-right">{s.requests}</td>
                      <td className="px-4 py-3 text-right text-fg">{s.approvedDays}</td>
                      <td className="px-4 py-3 text-right">
                        {s.isEntitlementSet ? `${s.remainingDays} of ${s.entitlementDays}` : "Not set"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {s.isEntitlementSet ? `${s.utilizationPercent}%` : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Breakdown title="By branch" rows={data.byBranch} />
              <Breakdown title="By leave type" rows={data.byType} />
              <Breakdown title="By status" rows={data.byStatus} />
              <Breakdown title={`By month, ${data.year}`} rows={data.byMonth} />
            </div>
          </div>
        ) : null}
      </LoadGate>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: LeaveReportRow[] }) {
  return (
    <div className="border border-border rounded-xl overflow-hidden self-start">
      <table className="w-full text-left text-sm text-muted">
        <thead className="bg-sidebar text-xs uppercase font-bold">
          <tr>
            <th className="px-4 py-2">{title}</th>
            <th className="px-4 py-2 text-right">Requests</th>
            <th className="px-4 py-2 text-right">Approved days</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.length === 0 ? (
            <tr>
              <td className="px-4 py-3" colSpan={3}>
                No requests in this period.
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.key}>
                <td className="px-4 py-2 text-fg">{r.label}</td>
                <td className="px-4 py-2 text-right">{r.requests}</td>
                <td className="px-4 py-2 text-right">{r.approvedDays}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
