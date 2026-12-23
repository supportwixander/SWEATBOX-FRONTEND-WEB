/**
 * Display rules for Staff Leave: calendar layout and spreadsheet rows.
 *
 * Free of React and of the API client so it can be unit-tested directly. Days
 * and balances always come from the backend; nothing here recalculates them.
 */

export type LeaveStatus = "Pending" | "Approved" | "Rejected" | "Cancelled";

export const LEAVE_STATUSES: LeaveStatus[] = ["Pending", "Approved", "Rejected", "Cancelled"];

export const LEAVE_STATUS_TONE: Record<string, "warning" | "success" | "danger" | "neutral"> = {
  Pending: "warning",
  Approved: "success",
  Rejected: "danger",
  Cancelled: "neutral",
};

/** ISO weekdays as the policy stores them. */
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const pad = (n: number) => String(n).padStart(2, "0");

/** `(2026, 2)` -> `{ from: "2026-02-01", to: "2026-02-28" }`; month is 1-12. */
export function monthRange(year: number, month: number): { from: string; to: string } {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    from: `${year}-${pad(month)}-01`,
    to: `${year}-${pad(month)}-${pad(last)}`,
  };
}

/** A month as Monday-first weeks of `yyyy-MM-dd`, with null outside it. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= days; d++) cells.push(`${year}-${pad(month)}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);

  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** Whether a leave covers a day. ISO dates compare correctly as text. */
export function covers(leave: { startDate: string; endDate: string }, day: string): boolean {
  return leave.startDate <= day && day <= leave.endDate;
}

export function dayCount(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"}`;
}

type ExportableLeave = {
  staffName: string;
  branchName: string;
  leaveTypeName: string;
  isPaid: boolean;
  startDate: string;
  endDate: string;
  totalDays: number;
  status: string;
  reason: string;
  appliedAt: string;
  decidedByName?: string | null;
  decisionComment?: string | null;
};

/** The leave history as spreadsheet rows, header first. */
export function leaveExportRows(items: ExportableLeave[]): (string | number)[][] {
  return [
    ["Staff", "Branch", "Leave Type", "Paid", "Start", "End", "Days", "Status", "Reason", "Applied", "Decided By", "Comment"],
    ...items.map((x) => [
      x.staffName,
      x.branchName,
      x.leaveTypeName,
      x.isPaid ? "Yes" : "No",
      x.startDate,
      x.endDate,
      x.totalDays,
      x.status,
      x.reason,
      x.appliedAt.slice(0, 10),
      x.decidedByName ?? "",
      x.decisionComment ?? "",
    ]),
  ];
}
