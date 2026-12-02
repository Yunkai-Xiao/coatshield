// Sign-in in a real browser against the production build on Postgres, with the stand-in
// identity provider (its outbox plays the inbox). Each test uses its own browser context and its
// own client address (x-forwarded-for), so the per-IP limits never couple tests or retries.
import { randomInt, randomUUID } from "node:crypto";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { confirmLinkPath, type OutboxEntry } from "../helpers/fake-gotrue";
import { AUTH_BASE_URL, FAKE_GOTRUE_ENV } from "./env";

const newEmail = () => `e2e-${randomUUID().slice(0, 12)}@example.test`;

async function freshContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}` },
  });
}

async function latestMail(email: string): Promise<OutboxEntry> {
  const base = process.env[FAKE_GOTRUE_ENV];
  if (!base) throw new Error("The stand-in identity provider is not running");
  const outbox = (await (await fetch(`${base}/__outbox`)).json()) as OutboxEntry[];
  const mine = outbox.filter((e) => e.email === email);
  expect(mine.length).toBeGreaterThan(0);
  return mine[mine.length - 1];
}

async function requestEmail(page: Page, email: string, path = "/login"): Promise<OutboxEntry> {
  await page.goto(path);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-send").click();
  await expect(page.locator("#login-sent-title")).toBeVisible();
  return latestMail(email);
}

async function confirmLink(page: Page, mail: OutboxEntry): Promise<void> {
  await page.goto(confirmLinkPath(mail));
  await page.locator("#confirm-continue").click();
}

async function signIn(page: Page, email = newEmail()): Promise<string> {
  const mail = await requestEmail(page, email);
  await confirmLink(page, mail);
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
  await expect(page.locator("#signed-in-email")).toHaveText(email);
  return email;
}

let context: BrowserContext;
let page: Page;

test.beforeEach(async ({ browser }) => {
  context = await freshContext(browser);
  page = await context.newPage();
});

test.afterEach(async () => {
  await context.close();
});

test("1. /dashboard → /login → email → link → Continue → the desk", async () => {
  const email = newEmail();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/login?next=%2Fdashboard`);
  await page.locator("#login-email").fill(email);
  await page.locator("#login-send").click();
  await expect(page.locator("#login-sent-title")).toBeVisible();
  const mail = await latestMail(email);

  const confirms: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === "/api/v1/auth/confirm") confirms.push(r.url());
  });
  await page.goto(confirmLinkPath(mail));
  await expect(page.locator("#confirm-continue")).toBeVisible();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/auth/confirm`);
  expect(confirms).toEqual([]);

  await page.locator("#confirm-continue").click();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
  await expect(page.locator("#signed-in-email")).toHaveText(email);
  await expect(page.locator("#no-salon-title")).toBeVisible();
  expect(confirms).toHaveLength(1);
});

test("2. the session cookie is HttpOnly, Lax and lasts 30 days", async () => {
  await signIn(page);
  const cookie = (await context.cookies()).find((c) => c.name === "cs_session");
  expect(cookie).toBeDefined();
  expect(cookie!.httpOnly).toBe(true);
  expect(cookie!.sameSite).toBe("Lax");
  const days = (cookie!.expires * 1000 - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(29);
  expect(days).toBeLessThan(31);
});

test("3. a reload keeps the session; another browser has none", async ({ browser }) => {
  const email = await signIn(page);
  await page.reload();
  await expect(page.locator("#signed-in-email")).toHaveText(email);
  const other = await freshContext(browser);
  const otherPage = await other.newPage();
  await otherPage.goto("/dashboard");
  await expect(otherPage).toHaveURL(`${AUTH_BASE_URL}/login?next=%2Fdashboard`);
  await other.close();
});

test("4. sign in by typing the 6-digit code", async () => {
  const email = newEmail();
  const mail = await requestEmail(page, email);
  await page.locator("#login-code").fill(mail.code);
  await page.locator("#login-verify").click();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
  await expect(page.locator("#signed-in-email")).toHaveText(email);
});

test("5. sign out ends the session", async () => {
  await signIn(page);
  await page.locator("#sign-out").click();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/login`);
  expect((await context.cookies()).find((c) => c.name === "cs_session")).toBeUndefined();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/login?next=%2Fdashboard`);
});

test("6. a used link shows the invalid-link message", async () => {
  const email = newEmail();
  const mail = await requestEmail(page, email);
  await confirmLink(page, mail);
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
  await confirmLink(page, mail);
  await expect(page.locator("#confirm-error")).toBeVisible();
  await expect(page.locator("#confirm-login-link")).toHaveAttribute("href", "/login");
});

test("7. an outside next= still ends on this site's /dashboard", async () => {
  const email = newEmail();
  const mail = await requestEmail(page, email, "/login?next=https://evil.test");
  await confirmLink(page, mail);
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
});

test("8. a well-formed but unknown cookie: the shell loads, then /login", async () => {
  await context.addCookies([
    { name: "cs_session", value: `v1.${"Q".repeat(43)}`, url: AUTH_BASE_URL, httpOnly: true, sameSite: "Lax" },
  ]);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/login?next=%2Fdashboard`);
  await expect(page.locator("#login-email")).toBeVisible();
});

test("9. signed in, the intake and the demo desk behave as for anyone", async () => {
  await signIn(page);
  await page.goto("/demo");
  for (const id of ["cs-101", "cs-102", "cs-103"]) {
    await expect(page.locator(`#queue-item-${id}`)).toBeVisible();
  }
  const res = await page.goto("/intake/kumo-atelier");
  expect(res?.status()).toBe(200);
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/intake/kumo-atelier`);
});

test("10. a cross-origin request cannot sign out", async () => {
  const email = await signIn(page);
  const res = await context.request.post("/api/v1/auth/logout", {
    headers: { origin: "https://evil.test", "content-type": "application/json" },
    data: {},
  });
  expect(res.status()).toBe(403);
  expect((await res.json()).code).toBe("bad_origin");
  const me = await (await context.request.get("/api/v1/me")).json();
  expect(me.user).toEqual({ email });
});

test("11. an over-long ?next= still signs in, to /dashboard", async () => {
  const email = newEmail();
  const mail = await requestEmail(page, email, `/login?next=${encodeURIComponent("/dashboard?q=" + "x".repeat(400))}`);
  await confirmLink(page, mail);
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
});

test("12. an address with + survives the link, encoded or literal", async () => {
  const email = `e2e+${randomUUID().slice(0, 8)}@example.test`;
  await signIn(page, email);

  // Supabase may put the address into the link as is: a literal "+" must stay "+".
  // Signed out first: /login sends a signed-in visitor straight on to /dashboard.
  await context.clearCookies();
  const literal = `e2e+${randomUUID().slice(0, 8)}@example.test`;
  const mail = await requestEmail(page, literal);
  await page.goto(`/auth/confirm#email=${mail.email}&code=${mail.code}`);
  await page.locator("#confirm-continue").click();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
  await expect(page.locator("#signed-in-email")).toHaveText(literal);
});

test("13. after a reload, a code already received can still be entered", async () => {
  const email = newEmail();
  const mail = await requestEmail(page, email);
  await page.reload();
  await page.locator("#login-email").fill(email);
  await page.locator("#login-have-code").click();
  await expect(page.locator("#login-code-email")).toHaveValue(email);
  await page.locator("#login-code").fill(mail.code);
  await page.locator("#login-verify").click();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
  await expect(page.locator("#signed-in-email")).toHaveText(email);
});

test("14. a second link opened in the same tab replaces the first", async () => {
  const first = await requestEmail(page, newEmail());
  const email = newEmail();
  const second = await requestEmail(page, email);
  await page.goto(confirmLinkPath(first));
  await expect(page.locator("#confirm-continue")).toBeVisible();
  await page.goto(`${AUTH_BASE_URL}${confirmLinkPath(second)}`);
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/auth/confirm`);
  await page.locator("#confirm-continue").click();
  await expect(page).toHaveURL(`${AUTH_BASE_URL}/dashboard`);
  await expect(page.locator("#signed-in-email")).toHaveText(email);
});
