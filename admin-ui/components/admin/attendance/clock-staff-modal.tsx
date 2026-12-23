"use client";

import { useState, type FormEvent } from "react";
import { Field, FIELD_CLASS, FormError, ToggleRow } from "@/components/ui/field";
import { Modal, SecondaryButton, SubmitButton } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { branchLabel, type Branch } from "@/lib/api/branches";
import { errorMessageOf } from "@/lib/api/http";
import { clockIn, clockOut } from "@/lib/api/staff-attendance";
import { currentPosition } from "./position";

const FORM_ID = "clock-staff-form";

export type StaffOption = {
  id: string;
  fullName?: string | null;
  name?: string | null;
  branchId?: string | null;
};

/**
 * Clocks another staff member in or out for today. The backend stamps the time
 * itself, so this cannot back-date a record.
 */
export function ClockStaffModal({
  staff,
  branches,
  onClose,
  onSaved,
}: {
  staff: StaffOption[];
  branches: Branch[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [action, setAction] = useState<"in" | "out">("in");
  const [staffId, setStaffId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [override, setOverride] = useState(false);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!staffId) return setError("Please choose a staff member.");
    if (action === "in" && !branchId) return setError("Please choose a branch.");

    setBusy(true);
    setError(null);
    try {
      if (action === "in") {
        const here = await currentPosition();
        await clockIn({ staffId, branchId, ...here, overrideApprovedLeave: override });
      } else {
        await clockOut({ staffId, notes: notes.trim() || undefined });
      }
      const person = staff.find((s) => s.id === staffId);
      toast.success(action === "in" ? "Clocked in" : "Clocked out", person?.fullName ?? person?.name ?? undefined);
      onSaved();
      onClose();
    } catch (err) {
      setError(errorMessageOf(err, "The attendance could not be saved."));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title="Clock Staff In or Out"
      subtitle="Records the current time for someone who cannot use the staff app."
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <SecondaryButton onClick={onClose} disabled={busy}>
            Close
          </SecondaryButton>
          <SubmitButton form={FORM_ID} submitting={busy}>
            {action === "in" ? "Clock in" : "Clock out"}
          </SubmitButton>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={submit} className="space-y-4">
        <Field label="Action" htmlFor="clock-action" required>
          <select
            id="clock-action"
            className={FIELD_CLASS}
            value={action}
            disabled={busy}
            onChange={(e) => setAction(e.target.value as "in" | "out")}
          >
            <option value="in">Clock in</option>
            <option value="out">Clock out</option>
          </select>
        </Field>
        <Field label="Staff" htmlFor="clock-staff" required>
          <select
            id="clock-staff"
            className={FIELD_CLASS}
            value={staffId}
            disabled={busy}
            onChange={(e) => {
              setStaffId(e.target.value);
              setBranchId(staff.find((s) => s.id === e.target.value)?.branchId ?? "");
            }}
          >
            <option value="">Choose a staff member</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName ?? s.name ?? s.id}
              </option>
            ))}
          </select>
        </Field>

        {action === "in" ? (
          <>
            <Field
              label="Branch"
              htmlFor="clock-branch"
              required
              hint="This device's location is sent, and must be inside the branch's attendance area."
            >
              <select
                id="clock-branch"
                className={FIELD_CLASS}
                value={branchId}
                disabled={busy}
                onChange={(e) => setBranchId(e.target.value)}
              >
                <option value="">Choose a branch</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {branchLabel(b)}
                  </option>
                ))}
              </select>
            </Field>
            <ToggleRow
              id="clock-override"
              label="Clock in despite approved leave"
              description="Without this, someone on approved leave today is refused."
              checked={override}
              disabled={busy}
              onChange={setOverride}
            />
          </>
        ) : (
          <Field label="Notes" htmlFor="clock-notes" hint="Optional. Replaces today's clock-out if there is one.">
            <textarea
              id="clock-notes"
              rows={2}
              className={FIELD_CLASS}
              value={notes}
              disabled={busy}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        )}
        <FormError message={error} />
      </form>
    </Modal>
  );
}
