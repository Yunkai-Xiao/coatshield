// Site-wide SEO constants. No "use client" and no Node-only imports: used by server
// components, metadata routes and route handlers alike.

export const SITE_NAME = "GroomShield";

function resolveSiteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

/** Absolute origin of the canonical site, without a trailing slash. */
export const SITE_URL = resolveSiteUrl();

/**
 * Shows the "Sign in" links in the header, mobile menu and footer. Build-time and public: set
 * NEXT_PUBLIC_SIGN_IN_ENABLED=1 in the deploy workflow's build environment together with the
 * Supabase variables when salon accounts open. The navbar still never calls /api/v1/me; /login works by URL either way.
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
