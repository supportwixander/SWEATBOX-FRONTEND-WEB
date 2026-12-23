"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Field, FIELD_CLASS, FormError } from "@/components/ui/field";
import { Modal, SecondaryButton, SubmitButton } from "@/components/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/table-states";
import { useToast } from "@/components/ui/toast";
import { errorMessageOf } from "@/lib/api/http";
import { listLeaveBalances, setLeaveEntitlement, type LeaveBalance } from "@/lib/api/staff-leaves";
import { dayCount } from "@/lib/staff-leave";
import { BranchSelect, useLoad, YearSelect } from "./leave-shared";

const FORM_ID = "leave-entitlement-form";

export function LeaveBalancesTab() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [branchId, setBranchId] = useState("");
  const [editing, setEditing] = useState<LeaveBalance | null>(null);

  const load = useCallback(() => listLeaveBalances(year, branchId), [year, branchId]);
  const balances = useLoad(load, "Failed to load leave balances");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <YearSelect value={year} onChange={setYear} />
        <BranchSelect value={branchId} onChange={setBranchId} />
      </div>

      <div className="border border-border rounded-xl overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm text-muted">
          <thead className="bg-sidebar text-xs uppercase font-bold">
            <tr>
              <th className="px-4 py-3">Staff</th>
              <th className="px-4 py-3">Branch</th>
              <th className="px-4 py-3 text-right">Entitlement</th>
              <th className="px-4 py-3 text-right">Approved</th>
              <th className="px-4 py-3 text-right">Used</th>
              <th className="px-4 py-3 text-right">Pending</th>
              <th className="px-4 py-3 text-right">Available</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {balances.loading ? (
              <LoadingState colSpan={8} />
            ) : balances.error ? (
              <ErrorState colSpan={8} message={balances.error} onRetry={balances.reload} />
            ) : !balances.data?.length ? (
              <EmptyState colSpan={8} icon="fa-users" title="No active staff found" />
            ) : (
              balances.data.map((b) => (
                <tr key={b.staffId}>
                  <td className="px-4 py-3 font-bold text-fg">{b.staffName}</td>
                  <td className="px-4 py-3">{b.branchName}</td>
                  <td className="px-4 py-3 text-right text-fg">
                    {b.isEntitlementSet ? b.entitlementDays : <span className="text-warning">Not set</span>}
                  </td>
                  <td className="px-4 py-3 text-right">{b.approvedDays}</td>
                  <td className="px-4 py-3 text-right">{b.usedDays}</td>
                  <td className="px-4 py-3 text-right">{b.pendingDays}</td>
                  <td className="px-4 py-3 text-right font-bold text-fg">{b.availableDays}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => setEditing(b)} className="text-accent-ink hover:underline">
                      Set entitlement
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing ? (
        <EntitlementModal balance={editing} onClose={() => setEditing(null)} onSaved={balances.reload} />
      ) : null}
    </div>
  );
}

function EntitlementModal({
  balance,
  onClose,
  onSaved,
}: {
  balance: LeaveBalance;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [days, setDays] = useState(balance.isEntitlementSet ? String(balance.entitlementDays) : "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (days === "") return setError("Please enter the number of days.");
    setBusy(true);
    setError(null);
    try {
      await setLeaveEntitlement(balance.staffId, balance.year, Number(days), reason);
      toast.success("Entitlement saved", `${balance.staffName} · ${balance.year}: ${dayCount(Number(days))}`);
      onSaved();
      onClose();
    } catch (err) {
      setError(errorMessageOf(err, "The entitlement could not be saved."));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title="Annual Entitlement"
      subtitle={`${balance.staffName} · ${balance.year}`}
      footer={
        <div className="flex justify-end gap-3">
          <SecondaryButton onClick={onClose} disabled={busy}>
            Close
          </SecondaryButton>
          <SubmitButton form={FORM_ID} submitting={busy}>
            Save
          </SubmitButton>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={submit} className="space-y-4">
        <Field
          label="Days per year"
          htmlFor="entitlement-days"
          required
          hint={`${dayCount(balance.approvedDays)} already approved. Later years use this number until you set their own.`}
        >
          <input
            id="entitlement-days"
            type="number"
            min={0}
            max={366}
            step={1}
            className={FIELD_CLASS}
            value={days}
            disabled={busy}
            onChange={(e) => setDays(e.target.value)}
          />
        </Field>
        <Field label="Note" htmlFor="entitlement-note" hint="Optional. Kept in the change log.">
          <input
            id="entitlement-note"
            maxLength={1000}
            className={FIELD_CLASS}
            value={reason}
            disabled={busy}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
