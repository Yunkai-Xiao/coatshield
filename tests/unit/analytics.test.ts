import { afterEach, describe, expect, test, vi } from "vitest";
import { isPrivatePath, sanitizeAnalyticsUrl, scrubEvent } from "@/lib/analytics";

describe("sanitizeAnalyticsUrl", () => {
  test.each([
    ["https://x.test/?utm_source=a#top", "https://x.test/"],
    [
      "https://x.test/zh/templates/matted-coat-waiver?ref=1",
      "https://x.test/zh/templates/matted-coat-waiver",
    ],
    ["/waiver-generator?x=1", "/waiver-generator"],
    ["https://x.test/dashboard?selected=cs-101", null],
    ["https://x.test/dashboard", null],
    ["https://x.test/dashboard/", null],
    ["https://x.test/intake/kumo-atelier?step=4", null],
    ["/intake", null],
    ["https://x.test/api/v1/intakes/cs-101", null],
    ["https://x.test/Dashboard?selected=1", null],
    ["https://x.test/INTAKE/kumo-atelier", null],
    ["https://x.test/intake-tips", "https://x.test/intake-tips"],
    ["https://x.test/dashboards", "https://x.test/dashboards"],
    ["http://[", null],
    ["https://x.test/%64ashboard?selected=1", null],
    ["https://x.test/%69ntake/kumo-atelier", null],
    ["https://x.test/%E0%A4%A", null],
    ["https://x.test/caf%C3%A9", "https://x.test/caf%C3%A9"],
    ["https://x.test/demo", null],
    ["https://x.test/demo?selected=cs-101", null],
    ["https://x.test/auth/confirm", null],
    ["https://x.test/login?next=%2Fdashboard", "https://x.test/login"],
    ["https://x.test/demos", "https://x.test/demos"],
    ["https://x.test/authors", "https://x.test/authors"],
  ])("%s → %s", (input, expected) => {
    expect(sanitizeAnalyticsUrl(input)).toBe(expected);
  });
});

describe("isPrivatePath", () => {
  test("matches the prefixes and their subpaths only", () => {
    expect(isPrivatePath("/api")).toBe(true);
    expect(isPrivatePath("/api/v1/salon")).toBe(true);
    expect(isPrivatePath("/apis")).toBe(false);
    expect(isPrivatePath("/")).toBe(false);
  });
});

describe("scrubEvent", () => {
  test("keeps the other fields, replaces url, does not mutate", () => {
    const event = { type: "vital" as const, url: "https://x.test/zh?utm=1", route: "/[lang]" };
    const result = scrubEvent(event);
    expect(result).toEqual({ type: "vital", url: "https://x.test/zh", route: "/[lang]" });
    expect(result).not.toBe(event);
    expect(event.url).toBe("https://x.test/zh?utm=1");
  });

  test("drops events from private pages", () => {
    expect(scrubEvent({ type: "pageview" as const, url: "https://x.test/dashboard?selected=cs-1" })).toBeNull();
  });

  test("replaces a route built from the query string with the path", () => {
    expect(
      scrubEvent({
        type: "vital" as const,
        url: "https://x.test/waiver-generator?campaign=waiver-generator",
        route: "/[campaign]",
      })
    ).toEqual({ type: "vital", url: "https://x.test/waiver-generator", route: "/waiver-generator" });
  });

  test("keeps a route made of the app's own params", () => {
    const event = { type: "vital" as const, url: "https://x.test/zh/templates/a?x=1", route: "/[lang]/templates/[slug]" };
    expect(scrubEvent(event)).toEqual({ ...event, url: "https://x.test/zh/templates/a" });
  });

  test("drops a vital whose route is still private after a client-side navigation", () => {
    expect(scrubEvent({ type: "vital" as const, url: "https://x.test/", route: "/dashboard" })).toBeNull();
    expect(scrubEvent({ type: "vital" as const, url: "https://x.test/", route: "/intake/[slug]" })).toBeNull();
  });
});

describe("ANALYTICS_ENABLED", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  test.each([
    [undefined, false],
    ["", false],
    ["development", false],
    ["preview", true],
    ["production", true],
  ])("VERCEL_ENV=%s → %s", async (value, expected) => {
    vi.stubEnv("VERCEL_ENV", value);
    vi.resetModules();
    const { ANALYTICS_ENABLED } = await import("@/lib/seo/site");
    expect(ANALYTICS_ENABLED).toBe(expected);
  });
});
