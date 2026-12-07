// The site origin and the robots policy come only from NEXT_PUBLIC_SITE_URL: no host-specific
// variable (the retired Vercel ones included) can change them. SITE_URL is computed at module
// load, so each test stubs the environment first and imports the modules afresh.
import { afterEach, describe, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("site origin and robots policy", () => {
  test("SITE_URL is NEXT_PUBLIC_SITE_URL without trailing slashes", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test//");
    vi.resetModules();
    const { SITE_URL, absoluteUrl } = await import("@/lib/seo/site");
    expect(SITE_URL).toBe("https://example.test");
    expect(absoluteUrl("/")).toBe("https://example.test");
    expect(absoluteUrl("/zh")).toBe("https://example.test/zh");
  });

  test("SITE_URL falls back to localhost and ignores Vercel variables", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "old.example.test");
    vi.resetModules();
    const { SITE_URL } = await import("@/lib/seo/site");
    expect(SITE_URL).toBe("http://localhost:3000");
  });

  test("robots.txt and the robots meta tag do not depend on VERCEL_ENV", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test");
    vi.resetModules();
    const robots = (await import("@/app/robots")).default;
    const { baseMetadata } = await import("@/lib/seo/metadata");
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
      sitemap: "https://example.test/sitemap.xml",
    });
    expect(baseMetadata("en").robots).toEqual({ index: true, follow: true });
  });
});
