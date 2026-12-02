// Sign-in switched off (this suite runs on the JSON store with no Supabase settings): /dashboard
// goes to /login, which explains and points to the demo desk; the new pages are noindex.
import { expect, test } from "@playwright/test";
import { BASE_URL, blockExternalRequests } from "./helpers";

test.beforeEach(async ({ context }) => {
  await blockExternalRequests(context);
});

const NO_REDIRECTS = { maxRedirects: 0 };

test("/dashboard redirects to /login with next, keeping the query", async ({ request }) => {
  const plain = await request.get("/dashboard", NO_REDIRECTS);
  expect(plain.status()).toBe(307);
  expect(plain.headers()["location"]).toMatch(/\/login\?next=%2Fdashboard$/);
  expect(plain.headers()["x-robots-tag"]).toBe("noindex, nofollow");

  const selected = await request.get("/dashboard?selected=cs-101", NO_REDIRECTS);
  expect(selected.status()).toBe(307);
  expect(selected.headers()["location"]).toMatch(/\/login\?next=%2Fdashboard%3Fselected%3Dcs-101$/);
});

test("the login page says sign-in is off and opens the demo desk", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(`${BASE_URL}/login?next=%2Fdashboard`);
  await expect(page.locator("#login-unavailable")).toBeVisible();
  await page.locator("#login-open-demo").click();
  await expect(page).toHaveURL(`${BASE_URL}/demo`);
  for (const id of ["cs-101", "cs-102", "cs-103"]) {
    await expect(page.locator(`#queue-item-${id}`)).toBeVisible();
  }
});

test("the new pages are noindex", async ({ request }) => {
  for (const path of ["/demo", "/login", "/auth/confirm"]) {
    const res = await request.get(path, NO_REDIRECTS);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["x-robots-tag"], path).toBe("noindex, nofollow");
  }
});

test("/api/v1/me reports sign-in off", async ({ request }) => {
  const res = await request.get("/api/v1/me");
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ auth: { enabled: false, methods: [] }, user: null, salon: null });
});

test("the navbar has no sign-in link while accounts are closed; /login still answers", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#nav-cta-intake")).toBeVisible();
  await expect(page.locator("#nav-sign-in")).toHaveCount(0);
  await page.goto("/login");
  await expect(page).toHaveURL(`${BASE_URL}/login`);
  await expect(page.locator("#login-unavailable")).toBeVisible();
});
