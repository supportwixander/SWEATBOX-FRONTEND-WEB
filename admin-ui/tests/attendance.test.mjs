import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  distanceMeters,
  filterAttendance,
  formatDistance,
  isStoredRecord,
  NO_ATTENDANCE_FILTERS,
} from "../lib/attendance.ts";

const row = (id, day, extra = {}) => ({
  id,
  attendanceDate: `${day}T00:00:00Z`,
  branchId: "kedoya",
  status: "Present",
  isLate: false,
  isManualEntry: false,
  ...extra,
});

const rows = [
  row("a", "2026-12-01"),
  row("b", "2026-12-15", { isLate: true }),
  row("c", "2026-12-31", { branchId: "pik", isManualEntry: true }),
  row("d", "2027-01-01", { status: "On Leave" }),
];
const ids = (f) => filterAttendance(rows, { ...NO_ATTENDANCE_FILTERS, ...f }).map((r) => r.id);

describe("attendance filters", () => {
  it("returns everything when nothing is chosen", () => {
    assert.deepEqual(ids({}), ["a", "b", "c", "d"]);
  });

  it("includes both ends of the date range", () => {
    assert.deepEqual(ids({ from: "2026-12-01", to: "2026-12-31" }), ["a", "b", "c"]);
    assert.deepEqual(ids({ from: "2027-01-01" }), ["d"]);
  });

  it("combines branch, status and flags", () => {
    assert.deepEqual(ids({ flag: "late" }), ["b"]);
    assert.deepEqual(ids({ flag: "manual", branchId: "pik" }), ["c"]);
    assert.deepEqual(ids({ flag: "manual", branchId: "kedoya" }), []);
    assert.deepEqual(ids({ status: "On Leave" }), ["d"]);
  });
});

describe("attendance records", () => {
  it("treats a leave day without a clock-in as derived", () => {
    assert.equal(isStoredRecord({ status: "On Leave", clockInTime: null }), false);
    assert.equal(isStoredRecord({ status: "Absent", clockInTime: null }), true);
    assert.equal(isStoredRecord({ status: "Present", clockInTime: "2026-12-01T01:00:00Z" }), true);
  });

  it("measures the distance to a branch", () => {
    const monas = { latitude: -6.1754, longitude: 106.8272 };
    assert.equal(distanceMeters(monas, monas), 0);
    // One thousandth of a degree of latitude is about 111 m.
    const near = distanceMeters(monas, { ...monas, latitude: -6.1744 });
    assert.ok(Math.abs(near - 111.2) < 0.5, String(near));
    assert.equal(formatDistance(near), "111 m");
    assert.equal(formatDistance(2345), "2.3 km");
  });
});
