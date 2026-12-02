"use client";

import { AlertCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { postJson } from "@/components/auth/auth-api";
import type { ApiErrorCode, ConfirmResponse } from "@/shared/api/dto";
import { apiPaths } from "@/shared/api/paths";
import { AFTER_LOGIN_PATH } from "@/shared/auth/constants";
import { safeNextPath } from "@/shared/auth/next-path";
import type { UIStrings } from "@/lib/i18n";

// The temporary test account's sign-in (docs/plans/2026-12-02-test-login.md). Shown by /login
// only when /api/v1/me lists the "password" method.

type ErrorCode = ApiErrorCode | "network";

function errorText(t: UIStrings, code: ErrorCode): string {
  if (code === "invalid_credentials") return t.auth.errorCredentials;
  if (code === "rate_limited") return t.auth.errorRateLimited;
  if (code === "invalid_body" || code === "invalid_json") return t.auth.errorEmail;
  return t.auth.errorGeneric;
}

export function PasswordSignInForm({
  next,
  standalone,
  disabled,
  onBusyChange,
}: {
  next: string;
  standalone: boolean;
  /** True while the page's other sign-in method has a request in flight. */
  disabled: boolean;
  /** Tells the page when this form's request starts and ends, so it can hold the other method. */
  onBusyChange: (busy: boolean) => void;
}) {
  const { t } = useLocale();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  // The code, not the text: the message follows a language switch.
  const [error, setError] = useState<ErrorCode | null>(null);

  function setPending(value: boolean) {
    setBusy(value);
    onBusyChange(value);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || disabled) return;
    setPending(true);
    setError(null);
    const result = await postJson<ConfirmResponse>(apiPaths.authPassword, {
      email,
      password,
      ...(next !== AFTER_LOGIN_PATH ? { next } : {}),
    });
    if (result.ok) {
      window.location.assign(safeNextPath(result.body.next));
      return;
    }
    setPending(false);
    setPassword("");
    setError(result.code);
  }

  const locked = busy || disabled;

  return (
    <form id="login-password-form" className="stack-6" onSubmit={submit} noValidate>
      <div className="stack-2">
        {standalone ? (
          <h1 className="page-title">{t.auth.loginTitle}</h1>
        ) : (
          <h2 className="card-title">{t.auth.passwordTitle}</h2>
        )}
        <p className="text-secondary">{t.auth.passwordHint}</p>
      </div>
      <div className="stack-3">
        <div className="field">
          <label htmlFor="login-password-email">{t.auth.emailLabel}</label>
          <input
            id="login-password-email"
            className="input"
            type="email"
            name="username"
            autoComplete="username"
            inputMode="email"
            required
            maxLength={254}
            readOnly={locked}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="login-password">{t.auth.passwordLabel}</label>
          <input
            id="login-password"
            className="input"
            type="password"
            name="password"
            autoComplete="current-password"
            required
            maxLength={256}
            readOnly={locked}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p className="notice notice-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{errorText(t, error)}</span>
          </p>
        )}
        <button
          type="submit"
          id="login-password-submit"
          // One primary button per view: next to the email form this one is secondary.
          className={`btn ${standalone ? "btn-primary" : "btn-secondary"} btn-block`}
          disabled={locked || email.trim() === "" || password === ""}
        >
          {t.auth.passwordSubmit}
        </button>
      </div>
    </form>
  );
}
