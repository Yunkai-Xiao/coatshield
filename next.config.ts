import type { NextConfig } from "next";

const NOINDEX_HEADER = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  // One branded 404 for unmatched URLs across the three root layouts ((default), (salon), [lang]):
  // src/app/global-not-found.tsx (node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/not-found.md).
  experimental: {
    globalNotFound: true,
  },
  // The Postgres driver is loaded with Node's own import at run time, not bundled (it is not on
  // Next's automatic list, unlike `pg`). Only src/server/repos/postgres/** imports it. On
  // Cloudflare Workers the OpenNext build uses the package's `workerd` export for packages listed
  // here.
  serverExternalPackages: ["postgres"],
  // English marketing pages are unprefixed; /en URLs would be duplicates.
  async redirects() {
    return [
      { source: "/en", destination: "/", permanent: true },
      { source: "/en/:path*", destination: "/:path*", permanent: true },
    ];
  },
  // Deprecated aliases for the pre-v1 paths; remove in Phase 4. Listed one by one: a catch-all
  // /api/:path* rewrite runs before dynamic routes and could capture /api/v1/intakes/[id].
  async rewrites() {
    return [
      { source: "/api/intakes", destination: "/api/v1/intakes" },
      { source: "/api/intakes/:id", destination: "/api/v1/intakes/:id" },
      { source: "/api/salon", destination: "/api/v1/salon" },
      { source: "/api/analyze-coat", destination: "/api/v1/analyze-coat" },
      { source: "/api/verify-vaccine", destination: "/api/v1/verify-vaccine" },
      { source: "/api/detect-breed", destination: "/api/v1/detect-breed" },
    ];
  },
  // Private and API routes carry noindex as a header too (robots.txt does not block them,
  // so crawlers can see it).
  // Every response sets Referrer-Policy: strict-origin, so no request (including
  // `document.referrer` on the next page) carries a path or query string such as /demo?selected=<intake id>; only the origin is sent.
  async headers() {
    return [
      { source: "/:path*", headers: [{ key: "Referrer-Policy", value: "strict-origin" }] },
      { source: "/api/:path*", headers: NOINDEX_HEADER },
      { source: "/dashboard", headers: NOINDEX_HEADER },
      { source: "/demo", headers: NOINDEX_HEADER },
      { source: "/login", headers: NOINDEX_HEADER },
      { source: "/auth/:path*", headers: NOINDEX_HEADER },
      { source: "/intake/:path*", headers: NOINDEX_HEADER },
    ];
  },
};

export default nextConfig;
