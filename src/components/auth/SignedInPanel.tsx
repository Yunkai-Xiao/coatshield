"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { postJson } from "./auth-api";
import { apiPaths } from "@/shared/api/paths";
import { LOGIN_PATH } from "@/shared/auth/constants";

// The signed-in desk before the user belongs to a salon (Phase 4a-1). Phase 4a-2 renders the
// member desk instead when /api/v1/me returns a salon.
export function SignedInPanel({ email }: { email: string }) {
  const { t } = useLocale();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setBusy(true);
    setFailed(false);
    const result = await postJson<{ ok: true }>(apiPaths.authLogout, {});
    if (result.ok) {
      // A full page load, so no signed-in state survives in memory.
      window.location.assign(LOGIN_PATH);
      return;
    }
    setBusy(false);
    setFailed(true);
  }

  return (
    <div className="surface-card" style={{ padding: 28 }} id="signed-in-panel">
      <p style={{ fontSize: "0.88rem", color: "var(--ink-muted)" }}>
        {t.auth.signedInAs} <strong id="signed-in-email">{email}</strong>
      </p>
      <h1 className="section-title" style={{ fontSize: "1.5rem", marginTop: 12 }} id="no-salon-title">
        {t.auth.noSalonTitle}
      </h1>
      <p style={{ color: "var(--ink-secondary)", marginTop: 8 }}>{t.auth.noSalonBody}</p>
      {failed && (
        <p className="inline-alert" role="alert" style={{ marginTop: 12 }}>
          {t.auth.errorGeneric}
        </p>
      )}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 20 }}>
        <Link href="/demo" className="btn btn-primary" id="signed-in-open-demo">
          {t.auth.tryDemo}
        </Link>
        <button type="button" className="btn btn-secondary" id="sign-out" disabled={busy} onClick={signOut}>
          {t.auth.signOut}
        </button>
      </div>
    </div>
  );
}
