// What Vercel Web Analytics and Speed Insights may see. One rule for both products, applied
// in the browser before anything is sent (see docs/plans/2026-12-02-vercel-analytics.md):
// the private pages (the groomer desks, sign-in links, intake links, the API) report nothing, and every other
// URL is reported without its query string or fragment.

// /login is deliberately not private: its page view (path only) measures the sign-up funnel.
export const PRIVATE_PREFIXES = ["/dashboard", "/demo", "/auth", "/intake", "/api"] as const;

/** The app's dynamic route params. Any other `[name]` in a route came from a query string. */
export const ROUTE_PARAMS = ["lang", "slug"] as const;

const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:\/\//i;
const ROUTE_PARAM = /\[(?:\.\.\.)?([^\]]*)\]/g;

/**
 * True for each of PRIVATE_PREFIXES and anything under it, case-insensitive and after
 * percent-decoding (`/%64ashboard` is the desk too). A path that cannot be decoded counts as private.
 */
export function isPrivatePath(pathname: string): boolean {
  let path: string;
  try {
    path = decodeURIComponent(pathname).toLowerCase();
  } catch {
    return true;
  }
  return PRIVATE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * The URL to report, or `null` to drop the event: private paths and unparsable URLs are
 * dropped; any other URL loses its query string and fragment.
 */
export function sanitizeAnalyticsUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url, "http://relative.invalid");
  } catch {
    return null;
  }
  if (isPrivatePath(parsed.pathname)) return null;
  return ABSOLUTE_URL.test(url) ? parsed.origin + parsed.pathname : parsed.pathname;
}

/** True when every `[name]` in the route is one of the app's own route params. */
function routeFromPathOnly(route: string): boolean {
  return [...route.matchAll(ROUTE_PARAM)].every(([, name]) =>
    (ROUTE_PARAMS as readonly string[]).includes(name)
  );
}

/**
 * `beforeSend` for both products: a copy with the sanitized URL, or `null` to drop it.
 * - A Speed Insights `route` that is still private (set before a client-side navigation
 *   finished) drops the event too.
 * - A `route` the SDK built from the query string (`/waiver-generator?campaign=…` becomes
 *   `/[campaign]`) is replaced by the sanitized path, so no query parameter name is sent.
 *   Web Analytics sends its route outside `beforeSend`; see the plan's Review log.
 */
export function scrubEvent<T extends { url: string; route?: string }>(event: T): T | null {
  if (typeof event.route === "string" && isPrivatePath(event.route)) return null;
  const url = sanitizeAnalyticsUrl(event.url);
  if (url === null) return null;
  if (typeof event.route === "string" && !routeFromPathOnly(event.route)) {
    return { ...event, url, route: new URL(url, "http://relative.invalid").pathname };
  }
  return { ...event, url };
}
