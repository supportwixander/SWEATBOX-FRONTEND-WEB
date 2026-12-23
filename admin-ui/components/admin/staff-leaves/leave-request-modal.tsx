"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Field, FIELD_CLASS, FormError } from "@/components/ui/field";
import { Modal, SecondaryButton, SubmitButton } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { errorMessageOf } from "@/lib/api/http";
import {
  listLeaveTypes,
  previewLeave,
  submitLeave,
  uploadLeaveAttachment,
  type LeavePreview,
} from "@/lib/api/staff-leaves";
import { dayCount } from "@/lib/staff-leave";
import { useLoad } from "./leave-shared";

const FORM_ID = "leave-request-form";
const MAX_BYTES = 5 * 1024 * 1024;

export function LeaveRequestModal({
  onClose,
  onSubmitted,
}: {
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const toast = useToast();
  const loadTypes = useCallback(() => listLeaveTypes(), []);
  const types = useLoad(loadTypes, "Failed to load leave types");

  const [leaveType, setLeaveType] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [checked, setChecked] = useState<{ key: string; result: LeavePreview } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = types.data?.find((t) => t.code === leaveType);
  const ready = Boolean(leaveType && startDate && endDate);
  const key = `${leaveType}|${startDate}|${endDate}`;
  const preview = ready && checked?.key === key ? checked.result : null;

  // The backend counts the days, since it knows the holidays and the balance.
  useEffect(() => {
    if (!ready) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      previewLeave({ leaveType, startDate, endDate, reason: "" }, abort.signal)
        .then((result) => setChecked({ key, result }))
        .catch(() => undefined); // Submitting reports any real problem.
    }, 300);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [ready, key, leaveType, startDate, endDate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!ready || !reason.trim()) return setError("Please fill in the type, the dates and the reason.");
    if (selected?.requiresAttachment && !file) return setError(`${selected.name} requires an attachment.`);
    if (file && file.size > MAX_BYTES) return setError("The file must be 5 MB or smaller.");

    setBusy(true);
    setError(null);
    try {
      const attachmentKey = file ? await uploadLeaveAttachment(file) : null;
      const saved = await submitLeave({ leaveType, startDate, endDate, reason, attachmentKey });
      toast.success("Leave request submitted", `${saved.leaveTypeName} · ${dayCount(saved.totalDays)}`);
      onSubmitted();
      onClose();
    } catch (err) {
      setError(errorMessageOf(err, "The request could not be submitted."));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title="Request Leave"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <SecondaryButton onClick={onClose} disabled={busy}>
            Close
          </SecondaryButton>
          <SubmitButton form={FORM_ID} submitting={busy} disabled={Boolean(preview?.problem)}>
            Submit request
          </SubmitButton>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={submit} className="space-y-4">
        <Field label="Leave type" htmlFor="leave-type" required hint={selected?.description} error={types.error}>
          <select
            id="leave-type"
            className={FIELD_CLASS}
            value={leaveType}
            disabled={busy}
            onChange={(e) => setLeaveType(e.target.value)}
          >
            <option value="">{types.loading ? "Loading…" : "Choose a type"}</option>
            {(types.data ?? []).map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
                {t.localName ? ` / ${t.localName}` : ""}
                {t.isPaid ? "" : " (unpaid)"}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Start date" htmlFor="leave-start" required>
            <input
              id="leave-start"
              type="date"
              className={FIELD_CLASS}
              value={startDate}
              disabled={busy}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
              }}
            />
          </Field>
          <Field label="End date" htmlFor="leave-end" required>
            <input
              id="leave-end"
              type="date"
              className={FIELD_CLASS}
              value={endDate}
              min={startDate || undefined}
              disabled={busy}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </Field>
        </div>

        {ready ? (
          <div className="bg-sidebar border border-border rounded-lg px-4 py-3 text-sm" aria-live="polite">
            {preview ? (
              <>
                <p className="text-fg font-bold">{dayCount(preview.totalDays)}</p>
                {preview.availableDays !== null ? (
                  <p className="text-xs text-muted">
                    {dayCount(preview.availableDays)} of annual leave available
                  </p>
                ) : null}
                {preview.problem ? <p className="text-xs text-danger mt-1">{preview.problem}</p> : null}
              </>
            ) : (
              <p className="text-muted">Counting the days…</p>
            )}
          </div>
        ) : null}

        <Field label="Reason" htmlFor="leave-reason" required>
          <textarea
            id="leave-reason"
            rows={3}
            maxLength={1000}
            className={FIELD_CLASS}
            value={reason}
            disabled={busy}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>

        <Field
          label="Attachment"
          htmlFor="leave-file"
          required={selected?.requiresAttachment}
          hint="PDF, JPG or PNG up to 5 MB, such as a medical certificate."
        >
          <input
            id="leave-file"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className={FIELD_CLASS}
            disabled={busy}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>

        <FormError message={error} />
      </form>
    </Modal>
  );
}
