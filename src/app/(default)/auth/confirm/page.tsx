"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { postJson } from "@/components/auth/auth-api";
import type { ConfirmResponse } from "@/shared/api/dto";
import { apiPaths } from "@/shared/api/paths";
import { safeNextPath } from "@/shared/auth/next-path";

// The emailed link: /auth/confirm#email=…&code=… (the same address and 6-digit code the person
// could type on /login, so one per-address attempt limit covers both). They are in the fragment,
// so they never reach a server log or a Referer. Nothing is sent until the visitor presses
// Continue, so a mail scanner that opens the link cannot use up the one-time code.
type State = "reading" | "ready" | "busy" | "invalid" | "error" | "rateLimited";
type Proof = { email: string; code: string };

/** Reads `email` and `code` from a fragment. Percent-decoding only: a literal "+" in an address
 *  stays "+" (URLSearchParams would turn it into a space). */
function readProof(hash: string): Proof | null {
  const fields = new Map<string, string>();
  for (const part of hash.replace(/^#/, "").split("&")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    try {
      fields.set(part.slice(0, eq), decodeURIComponent(part.slice(eq + 1)));
    } catch {
      return null;
    }
  }
  const email = fields.get("email")?.trim().toLowerCase() ?? "";
  const code = fields.get("code") ?? "";
  if (!email.includes("@") || email.length > 254 || !/^[0-9]{6}$/.test(code)) return null;
  return { email, code };
}

export default function ConfirmPage() {
  const { t } = useLocale();
  const [proof, setProof] = useState<Proof | null>(null);
  const [state, setState] = useState<State>("reading");
  // The last fragment read. React Strict Mode (next dev) runs the effect twice; the second run sees
  // the already-scrubbed address and must keep what the first one read, not call the link invalid.
  const read = useRef<Proof | null | undefined>(undefined);

  useEffect(() => {
    // On load, and again whenever another link is opened in this tab (only the fragment changes,
    // so the page stays mounted).
    function take() {
      if (read.current === undefined || window.location.hash !== "") {
        read.current = readProof(window.location.hash);
        // Remove the code from the address bar (and so from history and any later copy of the URL).
        window.history.replaceState(null, "", "/auth/confirm");
      }
      setProof(read.current);
      setState(read.current ? "ready" : "invalid");
    }
    // Reading the fragment is only possible after mount (it never reaches the server render).
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, []);

  async function confirm() {
    if (!proof) return;
    setState("busy");
    const result = await postJson<ConfirmResponse>(apiPaths.authConfirm, proof);
    if (result.ok) {
      window.location.assign(safeNextPath(result.body.next));
      return;
    }
    if (result.code === "invalid_token" || result.code === "invalid_body") setState("invalid");
    else if (result.code === "rate_limited") setState("rateLimited");
    else setState("error");
  }

  return (
    <section className="page-shell">
      <div className="container-auth">
        <div className="panel stack-6">
          <div className="stack-2">
            <h1 className="page-title">{t.auth.confirmTitle}</h1>
            {(state === "ready" || state === "busy" || state === "error" || state === "rateLimited") && (
              <p className="text-secondary">{t.auth.confirmBody}</p>
            )}
          </div>
          {(state === "ready" || state === "busy" || state === "error" || state === "rateLimited") && (
            <div className="stack-3">
              {(state === "error" || state === "rateLimited") && (
                <p className="notice notice-error" role="alert" id="confirm-error">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>{state === "rateLimited" ? t.auth.errorRateLimited : t.auth.errorGeneric}</span>
                </p>
              )}
              <button
                type="button"
                id="confirm-continue"
                className="btn btn-primary btn-block"
                disabled={state === "busy"}
                onClick={confirm}
              >
                {t.auth.confirmButton}
              </button>
            </div>
          )}
          {state === "invalid" && (
            <div className="stack-4">
              <p className="notice notice-error" role="alert" id="confirm-error">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{t.auth.errorInvalidLink}</span>
              </p>
              <div>
                <Link href="/login" className="btn btn-primary" id="confirm-login-link">
                  {t.nav.signIn}
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
