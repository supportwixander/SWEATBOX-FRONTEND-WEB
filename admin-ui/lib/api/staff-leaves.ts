import { authFetch } from "@/lib/auth/client-fetch";
import { redirectToLoginIfUnauthorized } from "@/lib/auth/client-guard";
import type { LeaveStatus } from "@/lib/staff-leave";
import { ApiError, apiGet, apiPost, apiPut, apiUrl } from "./http";

/** Staff leave (`StaffLeavesController`, `/api/v1/staff-leaves`). */
const BASE = "/api/v1/staff-leaves";

export type LeaveType = {
  code: string;
  name: string;
  localName: string;
  description: string;
  isPaid: boolean;
  deductsAnnualBalance: boolean;
  maxDaysPerYear: number | null;
  requiresAttachment: boolean;
  isActive: boolean;
};

export type LeaveHistoryEntry = {
  fromStatus: string | null;
  toStatus: string;
  changedByName: string;
  comment: string;
  changedAt: string;
};

export type Leave = {
  id: string;
  staffId: string;
  staffName: string;
  position: string;
  branchId: string;
  branchName: string;
  leaveType: string;
  leaveTypeName: string;
  isPaid: boolean;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  hasAttachment: boolean;
  status: LeaveStatus;
  appliedAt: string;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionComment: string | null;
  /** Set when approved leave was ended early: the last day first approved. */
  originalEndDate?: string | null;
  history: LeaveHistoryEntry[];
};

export type LeaveBalance = {
  staffId: string;
  staffName: string;
  branchName: string;
  year: number;
  /** False when nobody has set this person's annual entitlement yet. */
  isEntitlementSet: boolean;
  entitlementDays: number;
  approvedDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;
  availableDays: number;
  byType: {
    leaveType: string;
    leaveTypeName: string;
    approvedDays: number;
    pendingDays: number;
    maxDaysPerYear: number | null;
  }[];
};

export type LeaveDashboard = {
  balance: LeaveBalance;
  todayLeave: Leave | null;
  pendingRequests: Leave[];
  upcomingLeaves: Leave[];
};

export type LeavePolicy = {
  /** ISO weekdays, 1 = Monday. */
  nonWorkingDays: number[];
  holidays: string[];
  defaultEntitlementDays: number | null;
  maxBackdateDays: number;
};

export type LeavePreview = {
  totalDays: number;
  availableDays: number | null;
  problem: string | null;
};

export type LeaveReportRow = { key: string; label: string; requests: number; approvedDays: number };

export type LeaveReport = {
  year: number;
  month: number | null;
  totalRequests: number;
  totalApprovedDays: number;
  byStatus: LeaveReportRow[];
  byType: LeaveReportRow[];
  byBranch: LeaveReportRow[];
  byMonth: LeaveReportRow[];
  byStaff: {
    staffId: string;
    staffName: string;
    branchName: string;
    requests: number;
    approvedDays: number;
    isEntitlementSet: boolean;
    entitlementDays: number;
    remainingDays: number;
    utilizationPercent: number;
  }[];
};

export type LeaveInput = {
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  attachmentKey?: string | null;
};

export type LeavePage = {
  items: Leave[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type LeaveFilters = {
  staffId?: string;
  branchId?: string;
  leaveType?: string;
  status?: string;
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

function query(params: Record<string, string | number | null | undefined | boolean>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export const listLeaveTypes = (includeInactive = false) =>
  apiGet<LeaveType[]>(`${BASE}/types${query({ includeInactive })}`, {
    errorMessage: "Failed to load leave types",
  });

export const saveLeaveType = (type: LeaveType) =>
  apiPut<LeaveType>(`${BASE}/types`, type, { errorMessage: "Failed to save the leave type" });

export const getLeavePolicy = () =>
  apiGet<LeavePolicy>(`${BASE}/policy`, { errorMessage: "Failed to load the leave policy" });

export const saveLeavePolicy = (policy: LeavePolicy) =>
  apiPut<LeavePolicy>(`${BASE}/policy`, policy, { errorMessage: "Failed to save the leave policy" });

// --- my leave ---------------------------------------------------------------

export const getMyLeaveDashboard = () =>
  apiGet<LeaveDashboard>(`${BASE}/me/dashboard`, { errorMessage: "Failed to load your leave" });

/** Also the only endpoint that tells an account its own staff id. */
export const getMyLeaveBalance = () =>
  apiGet<LeaveBalance>(`${BASE}/me/balance`, { errorMessage: "Failed to load your staff record" });

export const listMyLeaves = (filters: LeaveFilters) =>
  apiGet<LeavePage>(`${BASE}/me${query(filters)}`, { errorMessage: "Failed to load your leave history" });

export const previewLeave = (input: LeaveInput, signal?: AbortSignal) =>
  apiPost<LeavePreview>(`${BASE}/me/preview`, input, {
    signal,
    errorMessage: "Could not work out the number of days",
  });

export const submitLeave = (input: LeaveInput) =>
  apiPost<Leave>(`${BASE}/me`, input, { errorMessage: "Failed to submit the leave request" });

export const cancelMyLeave = (id: string, comment: string) =>
  apiPost<Leave>(`${BASE}/me/${id}/cancel`, { comment }, { errorMessage: "Failed to cancel the request" });

/** Uploads a PDF, JPG or PNG; the returned key goes into the request. */
export async function uploadLeaveAttachment(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);

  const res = await authFetch(apiUrl(`${BASE}/me/attachments`), { method: "POST", body });
  redirectToLoginIfUnauthorized(res.status);

  const data = (await res.json().catch(() => null)) as
    | { attachmentKey?: string; message?: string }
    | null;

  if (!res.ok || !data?.attachmentKey) {
    throw new ApiError(data?.message ?? "Failed to upload the attachment", res.status, data);
  }
  return data.attachmentKey;
}

/**
 * Opens an attachment in a new tab. The file is private, so it is fetched with
 * the caller's token; the tab is opened first, or the browser would treat it as
 * a pop-up.
 */
export async function openLeaveAttachment(id: string): Promise<void> {
  const tab = window.open("", "_blank");
  try {
    const res = await authFetch(apiUrl(`${BASE}/${id}/attachment`));
    redirectToLoginIfUnauthorized(res.status);
    if (!res.ok) throw new ApiError("The attachment could not be opened.", res.status);

    const url = URL.createObjectURL(await res.blob());
    if (tab) tab.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    tab?.close();
    throw err;
  }
}

// --- management -------------------------------------------------------------

export const listLeaves = (filters: LeaveFilters) =>
  apiGet<LeavePage>(`${BASE}${query(filters)}`, { errorMessage: "Failed to load leave requests" });

export const approveLeave = (id: string, comment: string) =>
  apiPost<Leave>(`${BASE}/${id}/approve`, { comment }, { errorMessage: "Failed to approve the request" });

export const rejectLeave = (id: string, comment: string) =>
  apiPost<Leave>(`${BASE}/${id}/reject`, { comment }, { errorMessage: "Failed to reject the request" });

export const cancelLeave = (id: string, comment: string) =>
  apiPost<Leave>(`${BASE}/${id}/cancel`, { comment }, { errorMessage: "Failed to cancel the leave" });

export const getLeaveCalendar = (from: string, to: string, branchId: string, leaveType: string) =>
  apiGet<Leave[]>(`${BASE}/calendar${query({ from, to, branchId, leaveType })}`, {
    errorMessage: "Failed to load the leave calendar",
  });

export const getLeaveReport = (year: number, month: string, branchId: string) =>
  apiGet<LeaveReport>(`${BASE}/reports${query({ year, month, branchId })}`, {
    errorMessage: "Failed to load the leave report",
  });

export const listLeaveBalances = (year: number, branchId: string) =>
  apiGet<LeaveBalance[]>(`${BASE}/balances${query({ year, branchId })}`, {
    errorMessage: "Failed to load leave balances",
  });

export const setLeaveEntitlement = (staffId: string, year: number, days: number, reason: string) =>
  apiPut<LeaveBalance>(`${BASE}/balances/${staffId}`, { year, days, reason }, {
    errorMessage: "Failed to save the entitlement",
  });
