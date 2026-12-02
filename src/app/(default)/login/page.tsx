"use client";

import Link from "next/link";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { fetchMe, postJson } from "@/components/auth/auth-api";
import type { ApiErrorCode, ConfirmResponse } from "@/shared/api/dto";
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
  const [email, setEmail] = useState("");
  // The address the code was sent to: the code phase verifies against it, not the editable field.
  const [sentTo, setSentTo] = useState("");
  // True when the person came with a code from an earlier email (after a reload, say): the code
  // phase then also shows the address, editable.
  const [haveCode, setHaveCode] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    fetchMe().then((me) => {
      if (!live) return;
      if (me === null) setPhase("loadError");
      else if (!me.auth.enabled) setPhase("unavailable");
      else if (me.user) window.location.replace(next);
      else setPhase("email");
    });
    return () => {
      live = false;
    };
  }, [next, attempt]);

  async function sendEmail(event: FormEvent) {
    event.preventDefault();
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
    <section className="dash-shell">
      <div className="container-narrow" style={{ maxWidth: 480, padding: "48px 20px" }}>
        <div className="surface-card" style={{ padding: 28 }}>
          {phase === "checking" && <p id="login-checking">{t.auth.checking}</p>}

          {phase === "loadError" && (
            <div className="inline-alert" role="alert" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <span>{t.auth.errorGeneric}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAttempt((n) => n + 1)}>
                {t.demo.retry}
              </button>
            </div>
          )}

          {phase === "unavailable" && (
            <div id="login-unavailable">
              <h1 className="section-title" style={{ fontSize: "1.5rem" }}>
                {t.auth.unavailableTitle}
              </h1>
              <p style={{ color: "var(--ink-secondary)", marginTop: 8 }}>{t.auth.unavailableBody}</p>
              <Link href="/demo" className="btn btn-primary" id="login-open-demo" style={{ marginTop: 20 }}>
                {t.auth.tryDemo}
              </Link>
            </div>
          )}

          {phase === "email" && (
            <form id="login-email-form" onSubmit={sendEmail} noValidate>
              <h1 className="section-title" style={{ fontSize: "1.5rem" }}>
                {t.auth.loginTitle}
              </h1>
              <p style={{ color: "var(--ink-secondary)", marginTop: 8 }}>{t.auth.loginSubtitle}</p>
              <div className="field" style={{ marginTop: 20 }}>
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
                  readOnly={busy}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {error && (
                <p className="inline-alert" role="alert" style={{ marginTop: 12 }}>
                  {error}
                </p>
              )}
              <button
                type="submit"
                id="login-send"
                className="btn btn-primary"
                disabled={busy || email.trim() === ""}
                style={{ marginTop: 16, width: "100%" }}
              >
                {busy ? t.auth.sending : t.auth.sendLink}
              </button>
              <button
                type="button"
                id="login-have-code"
                className="btn btn-ghost btn-sm"
                style={{ marginTop: 10 }}
                disabled={busy}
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
              <p style={{ fontSize: "0.82rem", color: "var(--ink-muted)", marginTop: 14 }}>{t.auth.privacyNote}</p>
              <p style={{ fontSize: "0.88rem", marginTop: 14 }}>
                {t.auth.demoHint}{" "}
                <Link href="/demo" id="login-demo-link" style={{ textDecoration: "underline" }}>
                  {t.auth.tryDemo}
                </Link>
              </p>
            </form>
          )}

          {phase === "code" && (
            <form id="login-code-form" onSubmit={verifyCode} noValidate>
              <h1 className="section-title" style={{ fontSize: "1.5rem" }} id="login-sent-title">
                {haveCode ? t.auth.haveCode : t.auth.sentTitle}
              </h1>
              {haveCode ? (
                <div className="field" style={{ marginTop: 20 }}>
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
              ) : (
                <p style={{ color: "var(--ink-secondary)", marginTop: 8 }}>{t.auth.sentBody}</p>
              )}
              <div className="field" style={{ marginTop: 20 }}>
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
                <p className="inline-alert" role="alert" style={{ marginTop: 12 }}>
                  {error}
                </p>
              )}
              <button
                type="submit"
                id="login-verify"
                className="btn btn-primary"
                disabled={busy || code.length !== 6 || sentTo.trim() === ""}
                style={{ marginTop: 16, width: "100%" }}
              >
                {t.auth.verifyCode}
              </button>
              <button
                type="button"
                id="login-different-email"
                className="btn btn-ghost btn-sm"
                style={{ marginTop: 10 }}
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setPhase("email");
                }}
              >
                {t.auth.useDifferentEmail}
              </button>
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
