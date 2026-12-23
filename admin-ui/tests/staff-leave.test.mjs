import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { covers, leaveExportRows, monthGrid, monthRange } from "../lib/staff-leave.ts";

describe("leave calendar", () => {
  it("covers the whole month, leap years included", () => {
    assert.deepEqual(monthRange(2026, 12), { from: "2026-12-01", to: "2026-12-31" });
    assert.deepEqual(monthRange(2028, 2), { from: "2028-02-01", to: "2028-02-29" });
  });

  it("lays weeks out from Monday", () => {
    // 1 December 2026 is a Tuesday.
    const weeks = monthGrid(2026, 12);
    assert.deepEqual(weeks[0].slice(0, 2), [null, "2026-12-01"]);
    assert.ok(weeks.every((w) => w.length === 7));
    assert.equal(weeks.flat().filter(Boolean).length, 31);
    // 1 February 2027 is a Monday and the month is exactly four weeks.
    assert.equal(monthGrid(2027, 2).length, 4);
  });

  it("includes both ends of a leave, across months", () => {
    const leave = { startDate: "2026-12-30", endDate: "2027-01-02" };
    assert.ok(covers(leave, "2026-12-30") && covers(leave, "2027-01-02"));
    assert.ok(!covers(leave, "2026-12-29") && !covers(leave, "2027-01-03"));
  });
});

describe("leave export", () => {
  it("writes one row per request under a matching header", () => {
    const rows = leaveExportRows([
      {
        staffName: "Rani", branchName: "Kedoya", leaveTypeName: "Unpaid Leave", isPaid: false,
        startDate: "2026-12-23", endDate: "2026-12-24", totalDays: 2, status: "Pending",
        reason: "Trip", appliedAt: "2026-12-20T01:00:00Z", decidedByName: null,
      },
    ]);
    assert.equal(rows[1].length, rows[0].length);
    assert.equal(rows[1][rows[0].indexOf("Paid")], "No");
    assert.equal(rows[1][rows[0].indexOf("Applied")], "2026-12-20");
    assert.equal(rows[1][rows[0].indexOf("Decided By")], "");
  });
});
