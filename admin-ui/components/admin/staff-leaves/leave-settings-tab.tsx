"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Field, FIELD_CLASS, FormError, ToggleRow } from "@/components/ui/field";
import { Modal, SecondaryButton, SubmitButton } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { errorMessageOf } from "@/lib/api/http";
import {
  getLeavePolicy,
  listLeaveTypes,
  saveLeavePolicy,
  saveLeaveType,
  type LeavePolicy,
  type LeaveType,
} from "@/lib/api/staff-leaves";
import { jakartaDate } from "@/lib/jakarta-time";
import { WEEKDAYS } from "@/lib/staff-leave";
import { LoadGate, useLoad } from "./leave-shared";

const NEW_TYPE: LeaveType = {
  code: "",
  name: "",
  localName: "",
  description: "",
  isPaid: true,
  deductsAnnualBalance: false,
  maxDaysPerYear: null,
  requiresAttachment: false,
  isActive: true,
};

export function LeaveSettingsTab() {
  const loadPolicy = useCallback(() => getLeavePolicy(), []);
  const loadTypes = useCallback(() => listLeaveTypes(true), []);
  const policy = useLoad(loadPolicy, "Failed to load the leave policy");
  const types = useLoad(loadTypes, "Failed to load leave types");
  const [editing, setEditing] = useState<LeaveType | null>(null);

  return (
    <div className="space-y-8">
      <section>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h3 className="text-sm font-bold text-fg">Leave types</h3>
          <SecondaryButton onClick={() => setEditing(NEW_TYPE)}>Add type</SecondaryButton>
        </div>
        <LoadGate loading={types.loading && !types.data} error={types.error} onRetry={types.reload}>
          <div className="border border-border rounded-xl overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm text-muted">
              <thead className="bg-sidebar text-xs uppercase font-bold">
                <tr>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Pay</th>
                  <th className="px-4 py-3">Annual balance</th>
                  <th className="px-4 py-3">Yearly limit</th>
                  <th className="px-4 py-3">Attachment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(types.data ?? []).map((t) => (
                  <tr key={t.code}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-fg">{t.name}</p>
                      <p className="text-xs">{t.localName}</p>
                    </td>
                    <td className="px-4 py-3">{t.isPaid ? "Paid" : "Unpaid"}</td>
                    <td className="px-4 py-3">{t.deductsAnnualBalance ? "Deducted" : "Not used"}</td>
                    <td className="px-4 py-3">{t.maxDaysPerYear ?? "None"}</td>
                    <td className="px-4 py-3">{t.requiresAttachment ? "Required" : "Optional"}</td>
                    <td className="px-4 py-3">
                      <Badge tone={t.isActive ? "success" : "neutral"}>{t.isActive ? "Active" : "Off"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => setEditing(t)} className="text-accent-ink hover:underline">
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </LoadGate>
      </section>

      <section>
        <h3 className="text-sm font-bold text-fg mb-3">Policy</h3>
        <LoadGate loading={policy.loading && !policy.data} error={policy.error} onRetry={policy.reload}>
          {policy.data ? <PolicyForm policy={policy.data} /> : null}
        </LoadGate>
      </section>

      {editing ? (
        <TypeModal type={editing} onClose={() => setEditing(null)} onSaved={types.reload} />
      ) : null}
    </div>
  );
}

function PolicyForm({ policy }: { policy: LeavePolicy }) {
  const toast = useToast();
  const [form, setForm] = useState(policy);
  const [holiday, setHoliday] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleDay(day: number) {
    setForm((f) => ({
      ...f,
      nonWorkingDays: f.nonWorkingDays.includes(day)
        ? f.nonWorkingDays.filter((d) => d !== day)
        : [...f.nonWorkingDays, day],
    }));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setForm(await saveLeavePolicy(form));
      toast.success("Leave policy saved");
    } catch (err) {
      setError(errorMessageOf(err, "The policy could not be saved."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 max-w-2xl">
      <fieldset>
        <legend className="text-muted text-sm mb-1">Weekly days off (not counted as leave)</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((label, i) => (
            <label
              key={label}
              className="flex items-center gap-2 bg-sidebar border border-border rounded-lg px-3 py-2 text-sm text-fg cursor-pointer"
            >
              <input
                type="checkbox"
                className="accent-[#ffd700]"
                checked={form.nonWorkingDays.includes(i + 1)}
                onChange={() => toggleDay(i + 1)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <Field label="Holidays (not counted as leave)" htmlFor="holiday-date">
        <div className="flex gap-2">
          <input
            id="holiday-date"
            type="date"
            className={FIELD_CLASS}
            value={holiday}
            onChange={(e) => setHoliday(e.target.value)}
          />
          <SecondaryButton
            disabled={!holiday || form.holidays.includes(holiday)}
            onClick={() => {
              setForm((f) => ({ ...f, holidays: [...f.holidays, holiday].sort() }));
              setHoliday("");
            }}
          >
            Add
          </SecondaryButton>
        </div>
      </Field>
      {form.holidays.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {form.holidays.map((h) => (
            <li key={h} className="text-xs text-fg bg-sidebar border border-border rounded-full px-3 py-1">
              {jakartaDate(h)}
              <button
                type="button"
                className="ml-2 text-muted hover:text-danger"
                aria-label={`Remove ${jakartaDate(h)}`}
                onClick={() => setForm((f) => ({ ...f, holidays: f.holidays.filter((x) => x !== h) }))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field
          label="Default annual entitlement"
          htmlFor="default-entitlement"
          hint="Used only for staff without their own. Leave empty to set each person's yourself."
        >
          <input
            id="default-entitlement"
            type="number"
            min={0}
            max={366}
            className={FIELD_CLASS}
            value={form.defaultEntitlementDays ?? ""}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                defaultEntitlementDays: e.target.value === "" ? null : Number(e.target.value),
              }))
            }
          />
        </Field>
        <Field label="Backdate limit (days)" htmlFor="max-backdate" hint="How far in the past a request may start.">
          <input
            id="max-backdate"
            type="number"
            min={0}
            max={366}
            required
            className={FIELD_CLASS}
            value={form.maxBackdateDays}
            onChange={(e) => setForm((f) => ({ ...f, maxBackdateDays: Number(e.target.value) }))}
          />
        </Field>
      </div>

      <FormError message={error} />
      <SubmitButton submitting={busy}>Save policy</SubmitButton>
    </form>
  );
}

function TypeModal({
  type,
  onClose,
  onSaved,
}: {
  type: LeaveType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const isNew = type.code === "";
  const [form, setForm] = useState(type);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<LeaveType>) => setForm((f) => ({ ...f, ...change }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const saved = await saveLeaveType(form);
      toast.success("Leave type saved", saved.name);
      onSaved();
      onClose();
    } catch (err) {
      setError(errorMessageOf(err, "The leave type could not be saved."));
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title={isNew ? "Add Leave Type" : "Edit Leave Type"}
      subtitle="Changes apply to new requests only."
      footer={
        <div className="flex justify-end gap-3">
          <SecondaryButton onClick={onClose} disabled={busy}>
            Close
          </SecondaryButton>
          <SubmitButton form="leave-type-form" submitting={busy}>
            Save
          </SubmitButton>
        </div>
      }
    >
      <form id="leave-type-form" onSubmit={submit} className="space-y-4">
        {isNew ? (
          <Field label="Code" htmlFor="type-code" required hint="Letters, digits and underscores. Cannot be changed later.">
            <input
              id="type-code"
              required
              maxLength={20}
              className={FIELD_CLASS}
              value={form.code}
              onChange={(e) => set({ code: e.target.value.toUpperCase() })}
            />
          </Field>
        ) : null}
        <Field label="Name" htmlFor="type-name" required>
          <input
            id="type-name"
            required
            maxLength={60}
            className={FIELD_CLASS}
            value={form.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        </Field>
        <Field label="Indonesian name" htmlFor="type-local">
          <input
            id="type-local"
            maxLength={60}
            className={FIELD_CLASS}
            value={form.localName}
            onChange={(e) => set({ localName: e.target.value })}
          />
        </Field>
        <Field label="Description" htmlFor="type-description">
          <textarea
            id="type-description"
            rows={2}
            maxLength={150}
            className={FIELD_CLASS}
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </Field>
        <Field label="Yearly limit (days)" htmlFor="type-limit" hint="Leave empty for no limit.">
          <input
            id="type-limit"
            type="number"
            min={1}
            max={366}
            className={FIELD_CLASS}
            value={form.maxDaysPerYear ?? ""}
            onChange={(e) => set({ maxDaysPerYear: e.target.value === "" ? null : Number(e.target.value) })}
          />
        </Field>
        <ToggleRow
          id="type-paid"
          label="Paid leave"
          checked={form.isPaid}
          onChange={(isPaid) => set({ isPaid, deductsAnnualBalance: isPaid && form.deductsAnnualBalance })}
        />
        <ToggleRow
          id="type-deducts"
          label="Take days from the annual entitlement"
          checked={form.deductsAnnualBalance}
          disabled={!form.isPaid}
          onChange={(deductsAnnualBalance) => set({ deductsAnnualBalance })}
        />
        <ToggleRow
          id="type-attachment"
          label="Require an attachment"
          checked={form.requiresAttachment}
          onChange={(requiresAttachment) => set({ requiresAttachment })}
        />
        <ToggleRow
          id="type-active"
          label="Available to staff"
          checked={form.isActive}
          onChange={(isActive) => set({ isActive })}
        />
        <FormError message={error} />
      </form>
    </Modal>
  );
}
