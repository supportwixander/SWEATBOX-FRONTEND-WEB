import type { StaffAttendance } from "@/lib/attendance";
import { authFetch } from "@/lib/auth/client-fetch";
import { redirectToLoginIfUnauthorized } from "@/lib/auth/client-guard";
import { listBranches, type Branch } from "./branches";
import { ApiError, apiDelete, apiGet, apiPost, apiUrl } from "./http";
import { getMyLeaveBalance } from "./staff-leaves";

/** Staff attendance (`StaffAttendancesController`, `/api/v1/staff-attendances`). */
const BASE = "/api/v1/staff-attendances";

export type AttendanceStats = {
  /** Present, absent and on leave are today's; late counts every record. */
  totalPresent: number;
  totalAbsent: number;
  totalOnLeave: number;
  totalLate: number;
};

export type MyStaffRecord = { staffId: string; staffName: string; branch: Branch };

/**
 * The signed-in account's staff record and the branch it clocks in at.
 *
 * The staff id comes from the server's reading of the token, not from matching
 * names, so nobody can end up looking at a namesake's attendance.
 */
export async function getMyStaffRecord(): Promise<MyStaffRecord> {
  let staffId: string;
  try {
    staffId = (await getMyLeaveBalance()).staffId;
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) {
      throw new Error("Your account has no staff record, so there is no attendance to show.");
    }
    throw err;
  }

  const [staff, branches] = await Promise.all([
    apiGet<{ fullName: string; branchId: string }>(`/api/v1/staffs/${staffId}`, {
      errorMessage: "Failed to load your staff record",
    }),
    listBranches(),
  ]);
  const branch = branches.find((b) => b.id === staff.branchId);
  if (!branch) throw new Error("Your branch was not found or is inactive. Ask an admin to check your staff record.");
  return { staffId, staffName: staff.fullName, branch };
}

/** Today's record, or null when there is none (the API answers 404). */
export async function getTodayAttendance(staffId: string): Promise<StaffAttendance | null> {
  try {
    return await apiGet<StaffAttendance>(`${BASE}/today/${staffId}`, {
      errorMessage: "Failed to load today's attendance",
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export const listStaffAttendance = (staffId: string) =>
  apiGet<StaffAttendance[]>(`${BASE}/staff/${staffId}`, {
    errorMessage: "Failed to load the attendance history",
  });

export const getAttendanceStats = () =>
  apiGet<AttendanceStats>(`${BASE}/stats`, { errorMessage: "Failed to load attendance statistics" });

export type ClockInInput = {
  staffId: string;
  branchId: string;
  latitude: number;
  longitude: number;
  selfieImageUrl?: string;
  /** Honoured for SuperAdmin and Admin only. */
  overrideApprovedLeave?: boolean;
};

export const clockIn = (input: ClockInInput) =>
  apiPost<{ message?: string }>(
    `${BASE}/clock-in`,
    { ...input, deviceName: "Web Admin" },
    { errorMessage: "Clock in failed" }
  );

export const clockOut = (input: {
  staffId: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
}) => apiPost<{ message?: string }>(`${BASE}/clock-out`, input, { errorMessage: "Clock out failed" });

export const deleteAttendance = (id: string) =>
  apiDelete<{ message?: string }>(`${BASE}/${id}`, { errorMessage: "Failed to delete the record" });

/** Uploads the clock-in photo and returns its address. */
export async function uploadAttendancePhoto(photo: Blob): Promise<string> {
  const body = new FormData();
  body.append("file", photo, "clock-in.jpg");

  const res = await authFetch(apiUrl("/api/v1/files/upload"), { method: "POST", body });
  redirectToLoginIfUnauthorized(res.status);

  const data = (await res.json().catch(() => null)) as { url?: string; message?: string } | null;
  if (!res.ok || !data?.url) {
    throw new ApiError(data?.message ?? "Failed to upload the photo", res.status, data);
  }
  return data.url;
}
