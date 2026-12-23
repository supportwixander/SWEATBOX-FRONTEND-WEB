"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Field, FIELD_CLASS, FormError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/modal";
import { apiRequest, errorMessage } from "@/lib/api/client";
import { newPasswordProblem } from "@/lib/auth/password";

/** The mobile apps' reset flow: a 6-digit code by email, then a new password. */
export default function ForgotPasswordPage() {
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(path: string, body: Record<string, string>, next: "code" | "done") {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(path, { method: "POST", body, allowUnauthenticated: true });
      setStep(next);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function requestCode(e: FormEvent) {
    e.preventDefault();
    if (!busy) void send("/api/auth/forgot-password", { email: email.trim() }, "code");
  }

  function resetPassword(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const problem = /^\d{6}$/.test(code.trim())
      ? newPasswordProblem(password, confirm)
      : "Please enter the 6-digit code from the email.";
    if (problem) return setError(problem);
    void send(
      "/api/auth/reset-password",
      { email: email.trim(), token: code.trim(), newPassword: password },
      "done"
    );
  }

  return (
    <main className="min-h-screen bg-dark text-fg flex items-center justify-center px-4 py-6 sm:px-6 sm:py-8">
      <section className="w-full max-w-md bg-card border border-border rounded-xl p-5 sm:p-8">
        <h1 className="font-display text-xl sm:text-2xl font-bold mb-2">Reset Password</h1>

        {step === "email" ? (
          <form onSubmit={requestCode} className="space-y-4">
            <p className="text-sm text-muted">We will email you a code to set a new password.</p>
            <Field label="Email" htmlFor="reset-email" required>
              <input
                id="reset-email"
                type="email"
                autoComplete="email"
                required
                className={FIELD_CLASS}
                value={email}
                disabled={busy}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <FormError message={error} />
            <SubmitButton submitting={busy} className="w-full">
              Send code
            </SubmitButton>
          </form>
        ) : step === "code" ? (
          <form onSubmit={resetPassword} className="space-y-4">
            <p className="text-sm text-muted">
              Enter the code sent to <span className="text-fg break-all">{email.trim()}</span>. It is valid for 10
              minutes.
            </p>
            <Field label="Code" htmlFor="reset-code" required>
              <input
                id="reset-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className={`${FIELD_CLASS} font-mono tracking-[0.4em]`}
                value={code}
                disabled={busy}
                onChange={(e) => setCode(e.target.value)}
              />
            </Field>
            <Field label="New password" htmlFor="reset-password" required hint="At least 8 characters.">
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                className={FIELD_CLASS}
                value={password}
                disabled={busy}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Field label="Confirm new password" htmlFor="reset-confirm" required>
              <input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                className={FIELD_CLASS}
                value={confirm}
                disabled={busy}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            <FormError message={error} />
            <SubmitButton submitting={busy} className="w-full">
              Set new password
            </SubmitButton>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError(null);
                setCode("");
                setStep("email");
              }}
              className="w-full text-sm text-muted hover:text-fg"
            >
              Send a new code
            </button>
          </form>
        ) : (
          <p className="text-sm text-success bg-green-500/10 border border-green-500/30 px-3 py-2 rounded">
            Your password has been reset. You can now sign in with it.
          </p>
        )}

        <Link href="/login" className="block text-center text-sm text-accent-ink hover:underline mt-5">
          Back to login
        </Link>
      </section>
    </main>
  );
}
