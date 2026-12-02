// The temporary test login in a real browser (docs/plans/2026-12-02-test-login.md), against the
// same server as sign-in.spec.ts: both methods on, with a pair made up by global setup.
// Only test 1 submits the configured address (twice), so one CI retry stays under its limit of
// five attempts per 15 minutes.
import { randomInt } from "node:crypto";
import { expect, test, type Browser, type BrowserContext } from "@playwright/test";
import { AUTH_BASE_URL, TEST_LOGIN_EMAIL_ENV, TEST_LOGIN_PASSWORD_ENV } from "./env";

function pair(): { email: string; password: string } {
  const email = process.env[TEST_LOGIN_EMAIL_ENV];
  const password = process.env[TEST_LOGIN_PASSWORD_ENV];
  if (!email || !password) throw new Error("Global setup did not make a test-login pair");
  return { email, password };
}

async function freshContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}` },
  });
}

test("1. /dashboard → /login → wrong password → right password → the desk → sign out", async ({ browser }) => {
  const { email, password } = pair();
  const context = await freshContext(browser);
  const page = await context.newPage();

  await page.goto("/dashboard");
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/login?next=%2Fdashboard`);
  await expect(page.locator("#login-email-form")).toBeVisible();
  const form = page.locator("#login-password-form");
  await expect(form).toBeVisible();

  await page.locator("#login-password-email").fill(email);
  await page.locator("#login-password").fill(`${password}-wrong`);
  await page.locator("#login-password-submit").click();
  await expect(form.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator("#login-password")).toHaveValue("");
  expect((await context.cookies()).some((c) => c.name === "cs_session")).toBe(false);

  await page.locator("#login-password").fill(password);
  await page.locator("#login-password-submit").click();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
  await expect(page.locator("#signed-in-email")).toHaveText(email);

  const cookie = (await context.cookies()).find((c) => c.name === "cs_session")!;
  expect(cookie.httpOnly).toBe(true);
  expect(cookie.sameSite).toBe("Lax");
  const days = (cookie.expires * 1000 - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(29);
  expect(days).toBeLessThan(31);

  await page.reload();
  await expect(page.locator("#signed-in-email")).toHaveText(email);

  await page.locator("#sign-out").click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/login?next=%2Fdashboard`);
  await context.close();
});

test("2. /me lists both methods; a cross-origin password post is refused", async ({ request }) => {
  const me = await (await request.get("/api/v1/me")).json();
  expect(me.auth.methods).toEqual(["email", "password"]);
  const res = await request.post("/api/v1/auth/password", {
    headers: { origin: "https://evil.test" },
    data: { email: "a@example.test", password: "x" },
  });
  expect(res.status()).toBe(403);
});
