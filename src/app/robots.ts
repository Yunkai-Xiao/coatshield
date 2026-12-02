import type { MetadataRoute } from "next";
import { absoluteUrl, IS_INDEXABLE_DEPLOYMENT } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  // Preview deployments: keep everything out of every index.
  if (!IS_INDEXABLE_DEPLOYMENT) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  // One rule for all crawlers, search and AI alike (owner decision: allow AI crawlers).
  // /dashboard, /demo, /login, /auth/ and /intake/ are deliberately not disallowed: they carry noindex, and a crawler
  // that is blocked from fetching them could never see it.
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
