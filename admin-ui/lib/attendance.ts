/**
 * Display rules for staff attendance: filtering the log and the distance to a
 * branch. Free of React and of the API client so it can be unit-tested. Whether
 * a clock-in counts, and whether it was late, is always the backend's answer.
 */

export type StaffAttendance = {
  id: string;
  staffId: string;
  staffName: string;
  branchId: string;
  branchName: string;
  attendanceDate: string;
  clockInTime: string | null;
  clockOutTime: string | null;
  totalWorkingHours: number;
  /** Present, Absent, or On Leave (derived from approved leave, never stored). */
  status: string;
  latitude: number | null;
  longitude: number | null;
  selfieImageUrl: string | null;
  notes: string | null;
  deviceName: string | null;
  ipAddress: string | null;
  isLate: boolean;
  lateMinutes: number;
  isManualEntry: boolean;
  approvedBy: string | null;
  createdAt: string;
  updatedAt: string | null;
};

export const ATTENDANCE_STATUSES = ["Present", "Absent", "On Leave"];

export type AttendanceFilters = {
  branchId: string;
  status: string;
  flag: "" | "late" | "manual";
  /** `yyyy-MM-dd`, inclusive. */
  from: string;
  to: string;
};

export const NO_ATTENDANCE_FILTERS: AttendanceFilters = {
  branchId: "",
  status: "",
  flag: "",
  from: "",
  to: "",
};

/** The backend stores the Jakarta calendar day as midnight UTC. */
const dayOf = (row: Pick<StaffAttendance, "attendanceDate">) =>
  (row.attendanceDate ?? "").slice(0, 10);

export function filterAttendance<
  T extends Pick<
    StaffAttendance,
    "attendanceDate" | "branchId" | "status" | "isLate" | "isManualEntry"
  >,
>(rows: T[], f: AttendanceFilters): T[] {
  return rows.filter(
    (row) =>
      (!f.branchId || row.branchId === f.branchId) &&
      (!f.status || row.status === f.status) &&
      (f.flag !== "late" || row.isLate) &&
      (f.flag !== "manual" || row.isManualEntry) &&
      (!f.from || dayOf(row) >= f.from) &&
      (!f.to || dayOf(row) <= f.to)
  );
}

/** A leave day has no stored record behind it, so there is nothing to delete. */
export function isStoredRecord(row: Pick<StaffAttendance, "status" | "clockInTime">): boolean {
  return row.status !== "On Leave" || Boolean(row.clockInTime);
}

export type Coordinates = { latitude: number; longitude: number };

/** Great-circle metres, the same formula the backend checks the radius with. */
export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) *
      Math.cos(rad(b.latitude)) *
      Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
}
