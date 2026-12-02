"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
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
    <div className="panel stack-6" id="signed-in-panel">
      <div className="stack-2">
        <h1 className="page-title" id="no-salon-title">
          {t.auth.noSalonTitle}
        </h1>
        <p className="text-secondary">{t.auth.noSalonBody}</p>
        <p className="text-sm text-muted">
          {t.auth.signedInAs} <strong id="signed-in-email">{email}</strong>
        </p>
      </div>
      {failed && (
        <p className="notice notice-error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{t.auth.errorGeneric}</span>
        </p>
      )}
      <div className="cluster">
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
