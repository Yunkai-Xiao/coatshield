// No analytics script is rendered on any host: no script is requested, no beacon is sent, and
// the marketing pages log no errors.
import { expect, test } from "@playwright/test";
import { blockExternalRequests } from "./helpers";

test.beforeEach(async ({ context }) => {
  await blockExternalRequests(context);
});

const PAGES = [
  { path: "/", checkConsole: true },
  { path: "/zh", checkConsole: true },
  { path: "/waiver-generator", checkConsole: true },
  { path: "/demo", checkConsole: false },
  { path: "/login", checkConsole: false },
  // The intake page pre-warms models from (blocked) external hosts, so its console is not checked.
  { path: "/intake/kumo-atelier", checkConsole: false },
];

for (const { path, checkConsole } of PAGES) {
  test(`no analytics on ${path}`, async ({ page }) => {
    const requested: URL[] = [];
    const consoleErrors: string[] = [];
    page.on("request", (req) => requested.push(new URL(req.url())));
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    // Both SDKs inject their scripts in effects after hydration, which can run after `load`:
    // wait until the network is idle (external hosts are aborted at once, nothing polls).
    await page.goto(path, { waitUntil: "networkidle" });

    expect(requested.filter((u) => u.pathname.startsWith("/_vercel/")).map(String)).toEqual([]);
    expect(requested.filter((u) => u.hostname === "va.vercel-scripts.com").map(String)).toEqual([]);
    await expect(page.locator('script[src*="/_vercel/"], script[src*="vercel-scripts.com"]')).toHaveCount(0);
    expect(
      requested
        .filter((u) => u.hostname === "cloudflareinsights.com" || u.hostname.endsWith(".cloudflareinsights.com"))
        .map(String)
    ).toEqual([]);
    await expect(page.locator('script[src*="cloudflareinsights.com"]')).toHaveCount(0);
    const globals = await page.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      return { va: typeof w.va, si: typeof w.si };
    });
    expect(globals).toEqual({ va: "undefined", si: "undefined" });
    if (checkConsole) expect(consoleErrors).toEqual([]);
  });
}

test("every page sends Referrer-Policy: strict-origin", async ({ request }) => {
  for (const { path } of PAGES) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.headers()["referrer-policy"], path).toBe("strict-origin");
  }
});

test("a same-origin request from the desk carries only the origin as referrer", async ({ page, baseURL }) => {
  const referers: string[] = [];
  page.on("request", (req) => {
    const referer = req.headers()["referer"];
    if (referer && new URL(req.url()).origin === new URL(baseURL!).origin) referers.push(referer);
  });
  await page.goto("/demo?selected=cs-101", { waitUntil: "networkidle" });
  expect(referers.length).toBeGreaterThan(0);
  for (const referer of referers) expect(referer).toBe(`${new URL(baseURL!).origin}/`);
});
