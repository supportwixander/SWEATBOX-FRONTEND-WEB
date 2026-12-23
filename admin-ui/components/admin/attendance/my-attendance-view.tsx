"use client";

import { useCallback, useState } from "react";
import { LoadGate, StatCard, useLoad } from "@/components/admin/staff-leaves/leave-shared";
import { Badge } from "@/components/ui/badge";
import { FormError, InfoNote } from "@/components/ui/field";
import { ConfirmDialog, SubmitButton } from "@/components/ui/modal";
import { EmptyState, ErrorState, LoadingState, Pagination } from "@/components/ui/table-states";
import { useToast } from "@/components/ui/toast";
import { branchLabel } from "@/lib/api/branches";
import { errorMessageOf } from "@/lib/api/http";
import {
  clockIn,
  clockOut,
  getMyStaffRecord,
  getTodayAttendance,
  listStaffAttendance,
  uploadAttendancePhoto,
  type MyStaffRecord,
} from "@/lib/api/staff-attendance";
import { distanceMeters, formatDistance, type Coordinates, type StaffAttendance } from "@/lib/attendance";
import { jakartaDate, jakartaTime } from "@/lib/jakarta-time";
import { currentPosition } from "./position";
import { SelfieModal } from "./selfie-modal";

const PAGE_SIZE = 10;

/** The signed-in staff member's own clock and history, as in the staff app. */
export function MyAttendanceView() {
  const { data, error, loading, reload } = useLoad(getMyStaffRecord, "Failed to load your staff record");

  return (
    <LoadGate loading={loading && !data} error={error} onRetry={reload}>
      {data ? <MyAttendance me={data} /> : null}
    </LoadGate>
  );
}

function MyAttendance({ me }: { me: MyStaffRecord }) {
  const toast = useToast();
  const loadToday = useCallback(() => getTodayAttendance(me.staffId), [me.staffId]);
  const loadHistory = useCallback(() => listStaffAttendance(me.staffId), [me.staffId]);
  const today = useLoad(loadToday, "Failed to load today's attendance");
  const history = useLoad(loadHistory, "Failed to load the attendance history");
  const position = useLoad(currentPosition, "Your location could not be determined.");

  const [page, setPage] = useState(1);
  const [step, setStep] = useState<"photo" | "clock-out" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const record = today.data;
  const clockedIn = Boolean(record?.clockInTime);
  const clockedOut = Boolean(record?.clockOutTime);
  const onLeave = !clockedIn && record?.status === "On Leave";

  const radius = me.branch.attendanceRadiusMeter ?? 0;
  const distanceTo = (here: Coordinates) =>
    distanceMeters(here, {
      latitude: me.branch.latitude ?? 0,
      longitude: me.branch.longitude ?? 0,
    });
  const distance = position.data ? distanceTo(position.data) : null;
  const inRange = distance !== null && distance <= radius;

  /**
   * Reads the position again before sending: the one on screen may be from this
   * morning, on a page left open.
   */
  async function run(action: (here: Coordinates) => Promise<unknown>, done: string) {
    setBusy(true);
    setError(null);
    try {
      const here = await currentPosition();
      const away = distanceTo(here);
      if (away > radius) {
        throw new Error(
          `You are ${formatDistance(away)} from ${branchLabel(me.branch)}. Move within ${formatDistance(radius)} of it.`
        );
      }
      await action(here);
      toast.success(done);
      setStep(null);
      today.reload();
      history.reload();
    } catch (err) {
      setError(errorMessageOf(err, "Your attendance could not be saved. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  const doClockIn = (photo: Blob) =>
    run(async (here) => {
      const selfieImageUrl = await uploadAttendancePhoto(photo);
      await clockIn({ staffId: me.staffId, branchId: me.branch.id, ...here, selfieImageUrl });
    }, "Clocked in");

  const doClockOut = () => run((here) => clockOut({ staffId: me.staffId, ...here }), "Clocked out");

  function open(next: "photo" | "clock-out") {
    setError(null);
    setStep(next);
  }

  const rows = history.data ?? [];
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="bg-card rounded-xl border border-border p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-display font-bold uppercase text-fg">{me.staffName}</h2>
            <p className="text-sm text-muted">
              <i className="fas fa-map-marker-alt text-accent-ink mr-2" aria-hidden />
              {branchLabel(me.branch)}
            </p>
          </div>
          {today.loading || today.error || onLeave || clockedOut ? null : (
            <SubmitButton
              type="button"
              disabled={!inRange || busy}
              onClick={() => open(clockedIn ? "clock-out" : "photo")}
            >
              <i className={`fas ${clockedIn ? "fa-right-from-bracket" : "fa-right-to-bracket"}`} aria-hidden />
              {clockedIn ? "Clock out" : "Clock in"}
            </SubmitButton>
          )}
        </div>

        <LoadGate loading={today.loading && !record} error={today.error} onRetry={today.reload}>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Clock in" value={jakartaTime(record?.clockInTime)} />
            <StatCard label="Clock out" value={jakartaTime(record?.clockOutTime)} />
            <StatCard label="Today" value={record?.status ?? "Not recorded"} hint={lateHint(record)} />
            <StatCard
              label="Distance"
              value={distance === null ? "-" : formatDistance(distance)}
              hint={`must be within ${formatDistance(radius)}`}
            />
          </div>
        </LoadGate>

        {onLeave ? (
          <InfoNote>
            You are on approved leave today. Ask an admin to cancel the leave before clocking in.
          </InfoNote>
        ) : clockedOut ? (
          <InfoNote>Your attendance for today is complete.</InfoNote>
        ) : null}

        {!clockedOut && !onLeave ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button
              type="button"
              onClick={position.reload}
              disabled={position.loading}
              className="bg-sidebar border border-border text-fg px-4 py-2 rounded-lg text-sm hover:bg-fg/5 disabled:opacity-50"
            >
              <i className={`fas fa-location-crosshairs mr-2 ${position.loading ? "fa-spin" : ""}`} aria-hidden />
              {position.loading ? "Finding your location…" : "Update location"}
            </button>
            {position.error ? <span className="text-danger">{position.error}</span> : null}
            {distance !== null && !inRange ? (
              <span className="text-warning">You are outside the attendance area of your branch.</span>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-border">
          <h3 className="font-bold text-fg">My attendance history</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm text-muted">
            <thead className="bg-sidebar text-xs uppercase font-bold">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Clock in</th>
                <th className="px-4 py-3">Clock out</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {history.loading && !history.data ? (
                <LoadingState colSpan={5} />
              ) : history.error ? (
                <ErrorState colSpan={5} message={history.error} onRetry={history.reload} />
              ) : rows.length === 0 ? (
                <EmptyState colSpan={5} icon="fa-user-clock" title="No attendance recorded yet" />
              ) : (
                rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 text-fg">{jakartaDate(r.attendanceDate)}</td>
                    <td className="px-4 py-3">{r.branchName || "-"}</td>
                    <td className="px-4 py-3 font-mono">{jakartaTime(r.clockInTime)}</td>
                    <td className="px-4 py-3 font-mono">{jakartaTime(r.clockOutTime)}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex flex-wrap gap-2">
                        <AttendanceStatusBadge status={r.status} />
                        {r.isLate ? <Badge tone="danger">Late {r.lateMinutes} min</Badge> : null}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={rows.length}
          loading={history.loading}
          onChange={setPage}
          label="days"
        />
      </div>

      {step === "photo" ? (
        <SelfieModal
          busy={busy}
          error={error}
          onClose={() => setStep(null)}
          onConfirm={(photo) => void doClockIn(photo)}
        />
      ) : null}

      <ConfirmDialog
        open={step === "clock-out"}
        title="Clock out?"
        confirmLabel="Clock out"
        busy={busy}
        message={
          <div className="space-y-3">
            <p>This ends your attendance for today.</p>
            <FormError message={error} />
          </div>
        }
        onConfirm={() => void doClockOut()}
        onCancel={() => setStep(null)}
      />
    </div>
  );
}

function lateHint(record: StaffAttendance | null): string | undefined {
  return record?.isLate ? `late by ${record.lateMinutes} minutes` : undefined;
}

export function AttendanceStatusBadge({ status }: { status: string }) {
  const tone = status === "Present" ? "success" : status === "On Leave" ? "info" : "danger";
  return <Badge tone={tone}>{status}</Badge>;
}
