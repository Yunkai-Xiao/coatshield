import type { NextConfig } from "next";

const NOINDEX_HEADER = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  // English marketing pages are unprefixed; /en URLs would be duplicates.
  async redirects() {
    return [
      { source: "/en", destination: "/", permanent: true },
      { source: "/en/:path*", destination: "/:path*", permanent: true },
    ];
  },
  // Private and API routes carry noindex as a header too (robots.txt does not block them,
  // so crawlers can see it).
  async headers() {
    return [
      { source: "/api/:path*", headers: NOINDEX_HEADER },
      { source: "/dashboard", headers: NOINDEX_HEADER },
      { source: "/intake/:path*", headers: NOINDEX_HEADER },
    ];
  },
};

export default nextConfig;
