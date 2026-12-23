"use client";

import { useState, type FormEvent } from "react";
import { Field, FIELD_CLASS, FormError } from "@/components/ui/field";
import { Modal, SecondaryButton, SubmitButton } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { apiRequest, errorMessage } from "@/lib/api/client";
import { newPasswordProblem } from "@/lib/auth/password";

const FORM_ID = "password-form";

/**
 * Sets a password: the signed-in user's own, which needs the current one, or —
 * when `user` is given — someone else's, which only SuperAdmin may do.
 */
export function PasswordModal({
  user,
  onClose,
}: {
  user?: { id: string; name: string };
  onClose: () => void;
}) {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!user && !current) return setError("Please enter your current password.");
    const problem = newPasswordProblem(next, confirm);
    if (problem) return setError(problem);
    if (!user && current === next) return setError("The new password must differ from the current one.");

    setBusy(true);
    setError(null);
    try {
      if (user) {
        await apiRequest(`/api/users/${user.id}/reset-password`, {
          method: "PUT",
          body: { newPassword: next },
        });
      } else {
        await apiRequest("/api/auth/change-password", {
          method: "POST",
          body: { currentPassword: current, newPassword: next },
        });
      }
      toast.success("Password changed", user ? user.name : undefined);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const field = (
    id: string,
    label: string,
    value: string,
    onChange: (value: string) => void,
    autoComplete: string,
    hint?: string
  ) => (
    <Field label={label} htmlFor={id} required hint={hint}>
      <input
        id={id}
        type="password"
        autoComplete={autoComplete}
        className={FIELD_CLASS}
        value={value}
        disabled={busy}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title={user ? "Reset Password" : "Change Password"}
      subtitle={user?.name}
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <SecondaryButton onClick={onClose} disabled={busy}>
            Close
          </SecondaryButton>
          <SubmitButton form={FORM_ID} submitting={busy}>
            Save password
          </SubmitButton>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={submit} className="space-y-4">
        {user ? null : field("current-password", "Current password", current, setCurrent, "current-password")}
        {field("new-password", "New password", next, setNext, "new-password", "At least 8 characters.")}
        {field("confirm-password", "Confirm new password", confirm, setConfirm, "new-password")}
        <FormError message={error} />
      </form>
    </Modal>
  );
}
