"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { errorMessageOf } from "@/lib/api/http";
import { branchLabel, listBranches, type Branch } from "@/lib/api/branches";
import { LEAVE_STATUS_TONE } from "@/lib/staff-leave";
import { jakartaDateRange } from "@/lib/jakarta-time";

/**
 * Runs `load` now and whenever it changes, keeping the last data on screen
 * meanwhile. A slow answer to an earlier filter is dropped, never shown.
 */
export function useLoad<T>(load: () => Promise<T>, fallback: string) {
  const [tick, setTick] = useState(0);
  const [state, setState] = useState<{
    load: (() => Promise<T>) | null;
    tick: number;
    data: T | null;
    error: string | null;
  }>({ load: null, tick: 0, data: null, error: null });

  useEffect(() => {
    let live = true;
    load().then(
      (data) => live && setState({ load, tick, data, error: null }),
      (err) => live && setState({ load, tick, data: null, error: errorMessageOf(err, fallback) })
    );
    return () => {
      live = false;
    };
  }, [load, tick, fallback]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  return {
    data: state.data,
    error: state.error,
    loading: state.load !== load || state.tick !== tick,
    reload,
  };
}

export const SELECT_CLASS =
  "bg-sidebar border border-border text-fg px-3 py-2 rounded-lg text-sm focus:outline-none focus:border-sweat";

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={LEAVE_STATUS_TONE[status] ?? "neutral"}>{status}</Badge>;
}

export function leaveDates(leave: { startDate: string; endDate: string }): string {
  return jakartaDateRange(leave.startDate, leave.endDate);
}

export function leaveDay(date: string): string {
  return jakartaDateRange(date, date);
}

export function BranchSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const load = useCallback(() => listBranches(), []);
  const { data } = useLoad<Branch[]>(load, "Failed to load branches");

  return (
    <select
      aria-label="Branch"
      className={SELECT_CLASS}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All branches</option>
      {(data ?? []).map((b) => (
        <option key={b.id} value={b.id}>
          {branchLabel(b)}
        </option>
      ))}
    </select>
  );
}

export function YearSelect({ value, onChange }: { value: number; onChange: (year: number) => void }) {
  const current = new Date().getFullYear();
  return (
    <select
      aria-label="Year"
      className={SELECT_CLASS}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {[current + 1, current, current - 1, current - 2].map((y) => (
        <option key={y} value={y}>
          {y}
        </option>
      ))}
    </select>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="bg-sidebar border border-border rounded-xl p-4">
      <p className="text-[11px] uppercase font-bold tracking-wide text-muted">{label}</p>
      <p className="text-2xl font-display font-bold text-fg mt-1">{value}</p>
      {hint ? <p className="text-xs text-muted mt-0.5">{hint}</p> : null}
    </div>
  );
}

/** Loading and failure for sections that are not a table. */
export function LoadGate({
  loading,
  error,
  onRetry,
  children,
}: {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="text-sm text-danger">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="text-xs text-fg bg-fg/5 hover:bg-fg/10 border border-border px-4 py-2 rounded-lg"
        >
          Try again
        </button>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3 text-muted text-sm py-10">
        <i className="fas fa-circle-notch fa-spin text-accent-ink" aria-hidden />
        Loading…
      </div>
    );
  }
  return <>{children}</>;
}
