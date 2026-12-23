"use client";

import { useCallback, useState } from "react";
import { formatTime } from "@/components/admin/pt/pt-types";
import { useLoad } from "@/components/admin/staff-leaves/leave-shared";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/table-states";
import { useToast } from "@/components/ui/toast";
import { listMemberPtHistory } from "@/lib/api/pt-sessions";
import { downloadXlsx } from "@/lib/export";
import { jakartaDate } from "@/lib/jakarta-time";

type MemberOption = { id: string; fullName?: string | null };

const COLUMNS = ["Date", "Time", "Coach", "Branch", "Type", "Notes"];

/** PT sessions a member has completed, as the member sees them in the app. */
export function MemberPtHistory({ members, loading }: { members: MemberOption[]; loading: boolean }) {
  const toast = useToast();
  const [memberId, setMemberId] = useState("");
  const load = useCallback(
    async () => (memberId ? listMemberPtHistory(memberId) : []),
    [memberId]
  );
  const history = useLoad(load, "Failed to load the PT session history");

  const rows = (history.data ?? []).map((s) => ({
    id: s.id,
    cells: [
      jakartaDate(s.sessionDate),
      `${formatTime(s.startTime)} - ${formatTime(s.endTime)}`,
      s.coachName || "-",
      s.branchName || "-",
      s.trainingType || "-",
      s.notes || "-",
    ],
  }));

  async function exportXlsx() {
    const name = members.find((m) => m.id === memberId)?.fullName || "-";
    const sheet = [["Member Name", ...COLUMNS], ...rows.map((r) => [name, ...r.cells])];
    if (!(await downloadXlsx(sheet, "member-pt-sessions.xlsx"))) {
      toast.error("Could not export the history", "The file could not be generated.");
    }
  }

  return (
    <div className="bg-card rounded-xl border border-border p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h4 className="text-lg font-bold">Member PT Session History</h4>
        <button
          type="button"
          onClick={() => void exportXlsx()}
          disabled={history.loading || Boolean(history.error) || rows.length === 0}
          className="bg-sidebar border border-border text-fg px-4 py-2 rounded-lg text-sm hover:bg-fg/5 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <i className="fas fa-file-export mr-2" aria-hidden />
          Export
        </button>
      </div>

      <div className="mb-6">
        <label className="block text-xs uppercase font-bold text-muted mb-2">Select Member</label>
        <SearchableSelect
          options={members}
          value={memberId || null}
          onChange={(value) => setMemberId(value || "")}
          getOptionValue={(m) => m.id}
          getOptionLabel={(m) => m.fullName || "Unnamed Member"}
          placeholder="Search and select a member..."
          loading={loading}
          emptyText="No members found"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm text-muted">
          <thead className="bg-sidebar text-xs uppercase font-bold">
            <tr>
              {COLUMNS.map((c) => (
                <th key={c} className="px-4 py-3">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {!memberId ? (
              <EmptyState
                colSpan={COLUMNS.length}
                icon="fa-dumbbell"
                title="Select a member"
                description="Choose a member above to see the PT sessions they have completed."
              />
            ) : history.loading ? (
              <LoadingState colSpan={COLUMNS.length} />
            ) : history.error ? (
              <ErrorState colSpan={COLUMNS.length} message={history.error} onRetry={history.reload} />
            ) : rows.length === 0 ? (
              <EmptyState colSpan={COLUMNS.length} icon="fa-dumbbell" title="No completed PT sessions" />
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  {row.cells.map((cell, i) => (
                    <td key={COLUMNS[i]} className="px-4 py-3">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
