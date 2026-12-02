"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { PasswordSignInForm } from "@/components/auth/PasswordSignInForm";
import { fetchMe, postJson } from "@/components/auth/auth-api";
import type { ApiErrorCode, AuthMethod, ConfirmResponse } from "@/shared/api/dto";
import { apiPaths } from "@/shared/api/paths";
import { AFTER_LOGIN_PATH } from "@/shared/auth/constants";
import { safeNextPath } from "@/shared/auth/next-path";
import type { UIStrings } from "@/lib/i18n";

type Phase = "checking" | "unavailable" | "loadError" | "email" | "code";

function errorText(t: UIStrings, code: ApiErrorCode | "network"): string {
  if (code === "invalid_body" || code === "invalid_json") return t.auth.errorEmail;
  if (code === "rate_limited") return t.auth.errorRateLimited;
  if (code === "invalid_token") return t.auth.errorInvalidLink;
  return t.auth.errorGeneric;
}

function LoginContent() {
  const { t } = useLocale();
  // Normalised here, so an over-long or odd ?next= can never make the request invalid.
  const next = safeNextPath(useSearchParams().get("next"));
  const [phase, setPhase] = useState<Phase>("checking");
  // The sign-in methods that are on (from /api/v1/me): the email-code form, the test login, or both.
  const [methods, setMethods] = useState<AuthMethod[]>([]);
  const [email, setEmail] = useState("");
  // The address the code was sent to: the code phase verifies against it, not the editable field.
  const [sentTo, setSentTo] = useState("");
  // True when the person came with a code from an earlier email (after a reload, say): the code
  // phase then also shows the address, editable.
  const [haveCode, setHaveCode] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  // The password form's request in flight: the email form waits for it (one sign-in at a time).
  const [passwordBusy, setPasswordBusy] = useState(false);
  const emailLocked = busy || passwordBusy;
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    fetchMe().then((me) => {
      if (!live) return;
      if (me === null) setPhase("loadError");
      else if (!me.auth.enabled) setPhase("unavailable");
      else if (me.user) window.location.replace(next);
      else {
        setMethods(me.auth.methods);
        setPhase("email");
      }
    });
    return () => {
      live = false;
    };
  }, [next, attempt]);

  async function sendEmail(event: FormEvent) {
    event.preventDefault();
    if (emailLocked) return;
    const submitted = email;
    setBusy(true);
    setError(null);
    const result = await postJson<{ ok: true }>(apiPaths.authEmail, {
      email: submitted,
      ...(next !== AFTER_LOGIN_PATH ? { next } : {}),
    });
    setBusy(false);
    if (result.ok) {
      setSentTo(submitted);
      setHaveCode(false);
      setCode("");
      setPhase("code");
    } else {
      setError(errorText(t, result.code));
    }
  }

  async function verifyCode(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await postJson<ConfirmResponse>(apiPaths.authConfirm, { email: sentTo, code });
    if (result.ok) {
      window.location.assign(safeNextPath(result.body.next));
      return;
    }
    setBusy(false);
    setError(errorText(t, result.code));
  }

  return (
    <section className="page-shell">
      <div className="container-auth">
        <div className="panel">
          {phase === "checking" && (
            <p id="login-checking" className="text-secondary">
              {t.auth.checking}
            </p>
          )}

          {phase === "loadError" && (
            <div className="notice notice-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <div className="cluster grow">
                <span>{t.auth.errorGeneric}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAttempt((n) => n + 1)}>
                  {t.demo.retry}
                </button>
              </div>
            </div>
          )}

          {phase === "unavailable" && (
            <div id="login-unavailable" className="stack-6">
              <div className="stack-2">
                <h1 className="page-title">{t.auth.unavailableTitle}</h1>
                <p className="text-secondary">{t.auth.unavailableBody}</p>
              </div>
              <div className="cluster">
                <Link href="/demo" className="btn btn-primary" id="login-open-demo">
                  {t.auth.tryDemo}
                </Link>
                <Link href="/intake/kumo-atelier" className="btn btn-secondary" id="login-try-intake">
                  {t.auth.tryIntake}
                </Link>
              </div>
            </div>
          )}

          {phase === "email" && methods.includes("email") && (
            <form id="login-email-form" className="stack-6" onSubmit={sendEmail} noValidate>
              <div className="stack-2">
                <h1 className="page-title">{t.auth.loginTitle}</h1>
                <p className="text-secondary">{t.auth.loginSubtitle}</p>
              </div>
              <div className="stack-3">
                <div className="field">
                  <label htmlFor="login-email">{t.auth.emailLabel}</label>
                  <input
                    id="login-email"
                    className="input"
                    type="email"
                    name="email"
                    autoComplete="email"
                    inputMode="email"
                    required
                    maxLength={254}
                    readOnly={emailLocked}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {error && (
                  <p className="notice notice-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
                <button
                  type="submit"
                  id="login-send"
                  className="btn btn-primary btn-block"
                  disabled={emailLocked || email.trim() === ""}
                >
                  {busy ? t.auth.sending : t.auth.sendLink}
                </button>
                <div>
                  <button
                    type="button"
                    id="login-have-code"
                    className="btn btn-quiet btn-sm"
                    disabled={emailLocked}
                    onClick={() => {
                      setError(null);
                      setSentTo(email.trim().toLowerCase());
                      setHaveCode(true);
                      setCode("");
                      setPhase("code");
                    }}
                  >
                    {t.auth.haveCode}
                  </button>
                </div>
              </div>
              <div className="stack-2">
                <p className="text-sm text-muted">{t.auth.privacyNote}</p>
                <p className="text-ui">
                  {t.auth.demoHint}{" "}
                  <Link href="/demo" id="login-demo-link">
                    {t.auth.tryDemo}
                  </Link>
                </p>
              </div>
            </form>
          )}

          {phase === "email" && methods.includes("password") && (
            <>
              {methods.includes("email") && <hr className="divider" />}
              <PasswordSignInForm
                next={next}
                standalone={!methods.includes("email")}
                disabled={busy}
                onBusyChange={setPasswordBusy}
              />
            </>
          )}

          {phase === "code" && (
            <form id="login-code-form" className="stack-6" onSubmit={verifyCode} noValidate>
              <div className="stack-2">
                <h1 className="page-title" id="login-sent-title">
                  {haveCode ? t.auth.haveCode : t.auth.sentTitle}
                </h1>
                {!haveCode && <p className="text-secondary">{t.auth.sentBody}</p>}
              </div>
              <div className="stack-3">
                {haveCode && (
                  <div className="field">
                    <label htmlFor="login-code-email">{t.auth.emailLabel}</label>
                    <input
                      id="login-code-email"
                      className="input"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      maxLength={254}
                      readOnly={busy}
                      value={sentTo}
                      onChange={(e) => setSentTo(e.target.value)}
                    />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="login-code">{t.auth.codeLabel}</label>
                  <input
                    id="login-code"
                    className="input"
                    type="text"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))}
                  />
                </div>
                {error && (
                  <p className="notice notice-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
                <button
                  type="submit"
                  id="login-verify"
                  className="btn btn-primary btn-block"
                  disabled={busy || code.length !== 6 || sentTo.trim() === ""}
                >
                  {t.auth.verifyCode}
                </button>
                <div>
                  <button
                    type="button"
                    id="login-different-email"
                    className="btn btn-quiet btn-sm"
                    disabled={busy}
                    onClick={() => {
                      setError(null);
                      setPhase("email");
                    }}
                  >
                    {t.auth.useDifferentEmail}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  );
}
