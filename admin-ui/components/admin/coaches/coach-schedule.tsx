"use client";

import { useCallback } from "react";
import { formatTime, type PtSession } from "@/components/admin/pt/pt-types";
import { useLoad } from "@/components/admin/staff-leaves/leave-shared";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/table-states";
import { apiGet } from "@/lib/api/http";
import type { ApiClass } from "@/lib/api/classes";
import { listCoachPtSessions } from "@/lib/api/pt-sessions";
import { jakartaDate } from "@/lib/jakarta-time";

function sessionStatus(s: PtSession) {
  if (s.isCancelled) return <Badge tone="danger">Cancelled</Badge>;
  if (s.isCompleted) return <Badge>Completed</Badge>;
  return <Badge tone="success">Active</Badge>;
}

/** Classes the coach is due to teach. */
export function CoachUpcomingClasses({ coachId }: { coachId: string }) {
  const load = useCallback(
    () =>
      apiGet<ApiClass[]>(`/api/v1/coaches/${coachId}/upcoming-classes`, {
        errorMessage: "Failed to load upcoming classes",
      }),
    [coachId]
  );
  const { data, error, loading, reload } = useLoad(load, "Failed to load upcoming classes");

  return (
    <ScheduleTable
      headers={["Date", "Time", "Class", "Branch"]}
      loading={loading}
      error={error}
      onRetry={reload}
      empty="No upcoming classes"
      rows={(data ?? []).map((c) => ({
        key: c.id,
        cells: [
          // The class day is stored as a calendar date, not a moment in time.
          jakartaDate(c.classDate ? `${c.classDate.slice(0, 10)}T00:00:00Z` : null),
          `${formatTime(c.startTime)} - ${formatTime(c.endTime)}`,
          c.className,
          c.branchName || "-",
        ],
      }))}
    />
  );
}

/** Every PT session assigned to the coach, whatever its status. */
export function CoachPtSessions({ coachId }: { coachId: string }) {
  const load = useCallback(() => listCoachPtSessions(coachId), [coachId]);
  const { data, error, loading, reload } = useLoad(load, "Failed to load the coach's PT sessions");

  return (
    <ScheduleTable
      headers={["Date", "Time", "Type", "Branch", "Status"]}
      loading={loading}
      error={error}
      onRetry={reload}
      empty="No PT sessions"
      rows={(data ?? []).map((s) => ({
        key: s.id,
        cells: [
          jakartaDate(s.sessionDate),
          `${formatTime(s.startTime)} - ${formatTime(s.endTime)}`,
          s.trainingType || "-",
          s.branchName || "-",
          sessionStatus(s),
        ],
      }))}
    />
  );
}

function ScheduleTable({
  headers,
  rows,
  loading,
  error,
  empty,
  onRetry,
}: {
  headers: string[];
  rows: { key: string; cells: React.ReactNode[] }[];
  loading: boolean;
  error: string | null;
  empty: string;
  onRetry: () => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs text-muted">
        <thead className="bg-sidebar uppercase font-bold">
          <tr>
            {headers.map((h) => (
              <th key={h} className="px-3 py-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {loading ? (
            <LoadingState colSpan={headers.length} />
          ) : error ? (
            <ErrorState colSpan={headers.length} message={error} onRetry={onRetry} />
          ) : rows.length === 0 ? (
            <EmptyState colSpan={headers.length} icon="fa-calendar" title={empty} />
          ) : (
            rows.map((row) => (
              <tr key={row.key}>
                {row.cells.map((cell, i) => (
                  <td key={headers[i]} className="px-3 py-2 whitespace-nowrap">
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
