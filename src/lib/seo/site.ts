// Site-wide SEO constants. No "use client" and no Node-only imports: used by server
// components, metadata routes and route handlers alike.

export const SITE_NAME = "GroomShield";

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = explicit || (vercel ? `https://${vercel}` : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}

/** Absolute origin of the canonical site, without a trailing slash. */
export const SITE_URL = resolveSiteUrl();

/**
 * True for production and for local builds; false for Vercel preview/development
 * deployments, which must never be indexed.
 */
export const IS_INDEXABLE_DEPLOYMENT =
  !process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production";

/**
 * True only on Vercel production and preview deployments: renders Vercel Web Analytics and
 * Speed Insights (src/components/VercelInsights.tsx). False locally, in CI, in the browser tests
 * and under `vercel dev`, so no analytics script is requested there. Evaluated at build time.
 */
export const ANALYTICS_ENABLED =
  process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview";

/**
 * Shows the "Sign in" links in the header, mobile menu and footer. Build-time and public: set
 * NEXT_PUBLIC_SIGN_IN_ENABLED=1 in Vercel together with the Supabase variables when salon accounts
 * open. The navbar still never calls /api/v1/me; /login works by URL either way.
 */
export const SIGN_IN_LINK_ENABLED = process.env.NEXT_PUBLIC_SIGN_IN_ENABLED === "1";

/** `"/"` → SITE_URL; any other path is appended as-is. */
export function absoluteUrl(path: string): string {
  return path === "/" ? SITE_URL : `${SITE_URL}${path}`;
}

/**
 * The single source for platform names in marketing copy. GroomShield is used alongside
 * these products as a separate link; there is no data sync or official integration.
 */
export const PLATFORMS = ["MoeGo", "Square Appointments", "Vagaro", "Gingr", "Setmore"] as const;

/** Date the marketing copy last changed (ISO). Bump by hand when copy changes. */
export const CONTENT_UPDATED = "2026-12-02";
