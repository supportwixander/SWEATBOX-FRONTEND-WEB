"use client";

import { useCallback, useState } from "react";
import { getLeaveCalendar, listLeaveTypes, type Leave } from "@/lib/api/staff-leaves";
import { covers, monthGrid, monthRange, WEEKDAYS } from "@/lib/staff-leave";
import { jakartaDateInput } from "@/lib/jakarta-time";
import { LeaveDetailModal } from "./leave-detail-modal";
import { BranchSelect, LoadGate, SELECT_CLASS, useLoad } from "./leave-shared";

export function LeaveCalendarTab() {
  const [today] = useState(() => jakartaDateInput(new Date().toISOString()));
  const [month, setMonth] = useState(today.slice(0, 7));
  const [branchId, setBranchId] = useState("");
  const [leaveType, setLeaveType] = useState("");
  const [open, setOpen] = useState<Leave | null>(null);

  const [year, monthNo] = month.split("-").map(Number);
  const { from, to } = monthRange(year, monthNo);

  const loadTypes = useCallback(() => listLeaveTypes(true), []);
  const loadLeaves = useCallback(
    () => getLeaveCalendar(from, to, branchId, leaveType),
    [from, to, branchId, leaveType]
  );
  const types = useLoad(loadTypes, "Failed to load leave types");
  const leaves = useLoad(loadLeaves, "Failed to load the leave calendar");

  function step(by: number) {
    const d = new Date(Date.UTC(year, monthNo - 1 + by, 1));
    setMonth(d.toISOString().slice(0, 7));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="Previous month" className={SELECT_CLASS} onClick={() => step(-1)}>
          <i className="fas fa-chevron-left" aria-hidden />
        </button>
        <input
          type="month"
          aria-label="Month"
          className={SELECT_CLASS}
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
        <button type="button" aria-label="Next month" className={SELECT_CLASS} onClick={() => step(1)}>
          <i className="fas fa-chevron-right" aria-hidden />
        </button>
        <BranchSelect value={branchId} onChange={setBranchId} />
        <select
          aria-label="Leave type"
          className={SELECT_CLASS}
          value={leaveType}
          onChange={(e) => setLeaveType(e.target.value)}
        >
          <option value="">All types</option>
          {(types.data ?? []).map((t) => (
            <option key={t.code} value={t.code}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      <LoadGate loading={leaves.loading} error={leaves.error} onRetry={leaves.reload}>
        <p className="text-sm text-muted">
          {leaves.data?.length ? `${leaves.data.length} approved leave(s) this month` : "No approved leave this month."}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] table-fixed border border-border text-sm">
            <thead>
              <tr>
                {WEEKDAYS.map((d) => (
                  <th key={d} className="bg-sidebar text-xs uppercase text-muted py-2 border border-border">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {monthGrid(year, monthNo).map((week, i) => (
                <tr key={i}>
                  {week.map((day, j) => (
                    <td key={j} className="align-top h-24 p-1.5 border border-border">
                      {day ? (
                        <>
                          <span
                            className={`inline-block text-xs mb-1 px-1.5 rounded ${
                              day === today ? "bg-sweat text-black font-bold" : "text-muted"
                            }`}
                          >
                            {Number(day.slice(8))}
                          </span>
                          <div className="space-y-1">
                            {(leaves.data ?? [])
                              .filter((l) => covers(l, day))
                              .map((l) => (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => setOpen(l)}
                                  title={`${l.staffName} · ${l.branchName} · ${l.leaveTypeName}`}
                                  className="block w-full text-left text-[11px] leading-tight bg-green-500/10 text-success border border-green-500/20 rounded px-1.5 py-1"
                                >
                                  <span className="block truncate font-bold">{l.staffName}</span>
                                  <span className="block truncate">{l.branchName}</span>
                                </button>
                              ))}
                          </div>
                        </>
                      ) : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </LoadGate>

      {open ? (
        <LeaveDetailModal leave={open} as="manager" onClose={() => setOpen(null)} onChanged={leaves.reload} />
      ) : null}
    </div>
  );
}
