"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { scrubEvent } from "@/lib/analytics";

// Vercel Web Analytics and Speed Insights. Rendered by both root layouts only when
// ANALYTICS_ENABLED (Vercel production and preview builds). Every event passes through
// scrubEvent: /dashboard, /demo, /auth/*, /intake/* and /api/* report nothing, and query strings and
// fragments are removed. See docs/plans/2026-12-02-vercel-analytics.md.
export function VercelInsights() {
  return (
    <>
      <Analytics beforeSend={scrubEvent} />
      <SpeedInsights beforeSend={scrubEvent} />
    </>
  );
}
