"use client";

import { useState } from "react";
import { Field, FIELD_CLASS, FormError } from "@/components/ui/field";
import { Modal, SecondaryButton, SubmitButton } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { errorMessageOf } from "@/lib/api/http";
import {
  approveLeave,
  cancelLeave,
  cancelMyLeave,
  openLeaveAttachment,
  rejectLeave,
  type Leave,
} from "@/lib/api/staff-leaves";
import { jakartaDateTime } from "@/lib/jakarta-time";
import { dayCount } from "@/lib/staff-leave";
import { leaveDates, leaveDay, StatusBadge } from "./leave-shared";

/** One request with its audit trail, and what the viewer may do about it. */
export function LeaveDetailModal({
  leave,
  as,
  onClose,
  onChanged,
}: {
  leave: Leave;
  as: "owner" | "manager" | "viewer";
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pending = leave.status === "Pending";
  const canDecide = as === "manager" && pending;
  const canCancel =
    (as === "owner" && pending) || (as === "manager" && (pending || leave.status === "Approved"));

  async function run(action: () => Promise<Leave>, done: string | ((updated: Leave) => string)) {
    setBusy(true);
    setError(null);
    try {
      const updated = await action();
      toast.success(
        typeof done === "string" ? done : done(updated),
        `${updated.staffName} · ${leaveDates(updated)}`
      );
      onChanged();
      onClose();
    } catch (err) {
      setError(errorMessageOf(err, "The request could not be updated."));
      setBusy(false);
    }
  }

  function requireComment(message: string): boolean {
    if (comment.trim()) return true;
    setError(message);
    return false;
  }

  function reject() {
    if (requireComment("Please give a reason for rejecting the request.")) {
      void run(() => rejectLeave(leave.id, comment), "Leave rejected");
    }
  }

  function cancel() {
    if (as === "owner") {
      void run(() => cancelMyLeave(leave.id, comment), "Request cancelled");
    } else if (pending || requireComment("Please give a reason for cancelling an approved leave.")) {
      void run(
        () => cancelLeave(leave.id, comment),
        (updated) =>
          updated.status === "Approved"
            ? `Leave ended early, ${dayCount(leave.totalDays - updated.totalDays)} returned`
            : "Leave cancelled"
      );
    }
  }

  async function openAttachment() {
    try {
      await openLeaveAttachment(leave.id);
    } catch (err) {
      setError(errorMessageOf(err, "The attachment could not be opened."));
    }
  }

  const rows: [string, string][] = [
    ["Branch", leave.branchName || "-"],
    ["Leave type", `${leave.leaveTypeName} (${leave.isPaid ? "paid" : "unpaid"})`],
    ["Dates", leaveDates(leave)],
    ...(leave.originalEndDate
      ? ([["Ended early", `Approved until ${leaveDay(leave.originalEndDate)}`]] as [string, string][])
      : []),
    ["Total", dayCount(leave.totalDays)],
    ["Applied", jakartaDateTime(leave.appliedAt)],
  ];

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      size="lg"
      title={leave.staffName}
      subtitle={<StatusBadge status={leave.status} />}
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <SecondaryButton onClick={onClose} disabled={busy}>
            Close
          </SecondaryButton>
          {canCancel ? (
            <SecondaryButton onClick={cancel} disabled={busy}>
              {as === "owner" ? "Cancel request" : "Cancel leave"}
            </SecondaryButton>
          ) : null}
          {canDecide ? (
            <>
              <button
                type="button"
                onClick={reject}
                disabled={busy}
                className="px-5 py-3 rounded-lg font-bold bg-red-600 hover:bg-red-500 text-white disabled:opacity-60"
              >
                Reject
              </button>
              <SubmitButton
                type="button"
                submitting={busy}
                onClick={() => void run(() => approveLeave(leave.id, comment), "Leave approved")}
              >
                Approve
              </SubmitButton>
            </>
          ) : null}
        </div>
      }
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="text-fg">{value}</dd>
            </div>
          ))}
        </dl>

        <div>
          <p className="text-xs text-muted">Reason</p>
          <p className="text-sm text-fg whitespace-pre-wrap break-words">{leave.reason}</p>
        </div>

        {leave.hasAttachment ? (
          <SecondaryButton onClick={() => void openAttachment()}>
            <i className="fas fa-paperclip mr-2" aria-hidden />
            Open attachment
          </SecondaryButton>
        ) : null}

        <div>
          <p className="text-xs text-muted mb-2">History</p>
          <ol className="space-y-2">
            {leave.history.map((h, i) => (
              <li key={i} className="text-sm border-l-2 border-border pl-3">
                <p className="text-fg">
                  {h.toStatus === "Pending" ? "Submitted" : h.toStatus} by {h.changedByName}
                </p>
                <p className="text-xs text-muted">{jakartaDateTime(h.changedAt)}</p>
                {h.comment ? <p className="text-xs text-fg-soft break-words">{h.comment}</p> : null}
              </li>
            ))}
          </ol>
        </div>

        {canDecide || canCancel ? (
          <Field
            label="Comment"
            htmlFor="leave-comment"
            hint={
              as === "owner"
                ? "Optional."
                : pending
                  ? "Required when rejecting. The staff member sees it."
                  : "Required to cancel an approved leave. Days already taken are kept; today and later days are returned. The staff member sees it."
            }
          >
            <textarea
              id="leave-comment"
              rows={2}
              maxLength={1000}
              value={comment}
              disabled={busy}
              onChange={(e) => setComment(e.target.value)}
              className={FIELD_CLASS}
            />
          </Field>
        ) : null}

        <FormError message={error} />
      </div>
    </Modal>
  );
}
