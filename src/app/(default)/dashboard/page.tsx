"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { SignedInPanel } from "@/components/auth/SignedInPanel";
import { fetchMe } from "@/components/auth/auth-api";
import type { MeResponse } from "@/shared/api/dto";
import { LOGIN_PATH } from "@/shared/auth/constants";

// The signed-in desk. src/proxy.ts already sent visitors without a session cookie to /login;
// this page asks /api/v1/me for the truth (a cookie can be expired or revoked) and sends anyone
// not signed in to /login too. /login is not behind the proxy, so there is no loop.
type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; me: MeResponse };

export default function DashboardPage() {
  const { t } = useLocale();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    fetchMe().then((me) => {
      if (!live) return;
      if (me === null) return setState({ kind: "error" });
      if (me.user === null) {
        const here = window.location.pathname + window.location.search;
        window.location.replace(`${LOGIN_PATH}?next=${encodeURIComponent(here)}`);
        return;
      }
      setState({ kind: "ready", me });
    });
    return () => {
      live = false;
    };
  }, [attempt]);

  return (
    <section className="dash-shell">
      <div className="container-narrow" style={{ maxWidth: 560, padding: "48px 20px" }}>
        {state.kind === "loading" && <p id="dashboard-checking">{t.auth.checking}</p>}
        {state.kind === "error" && (
          <div
            id="dash-load-error"
            className="inline-alert"
            role="alert"
            style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}
          >
            <span>{t.demo.loadError}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setState({ kind: "loading" });
                setAttempt((n) => n + 1);
              }}
            >
              {t.demo.retry}
            </button>
          </div>
        )}
        {state.kind === "ready" && state.me.user && <SignedInPanel email={state.me.user.email} />}
      </div>
    </section>
  );
}
