// The marketing pages' language switch: real URLs per language, the right html[lang], and the
// /en redirects. The language links are plain hrefs, so no hydration wait is needed.
import { expect, test } from "@playwright/test";
import { blockExternalRequests } from "./helpers";

test.beforeEach(async ({ context }) => {
  await blockExternalRequests(context);
});

test("home switches between English and 中文 by URL", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const h1 = page.getByRole("heading", { level: 1 });
  const english = (await h1.textContent())?.trim() ?? "";
  expect(english).not.toBe("");

  await page.locator("#lang-menu-btn").click();
  await page.locator("#lang-btn-zh").click();
  await expect(page).toHaveURL(/\/zh$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hans");
  await expect(h1).not.toHaveText(english);
  await expect(h1).toHaveText(/\S/);

  await page.locator("#lang-menu-btn").click();
  await page.locator("#lang-btn-en").click();
  await expect(page).toHaveURL(/127\.0\.0\.1:3100\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(h1).toHaveText(english);
});

test("templates keep their path when the language changes", async ({ page }) => {
  await page.goto("/templates");
  await page.locator("#lang-menu-btn").click();
  await page.locator("#lang-btn-ja").click();
  await expect(page).toHaveURL(/\/ja\/templates$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
});

test("the language links are real hreflang links in the served HTML", async ({ request }) => {
  const html = await (await request.get("/templates")).text();
  expect(html).toMatch(/<a[^>]*href="\/zh\/templates"[^>]*hrefLang="zh-Hans"|<a[^>]*hrefLang="zh-Hans"[^>]*href="\/zh\/templates"/i);
  expect(html).toMatch(/<a[^>]*href="\/ko\/templates"[^>]*hrefLang="ko"|<a[^>]*hrefLang="ko"[^>]*href="\/ko\/templates"/i);
});

test("/en redirects to the unprefixed page", async ({ request, baseURL }) => {
  for (const [path, target] of [
    ["/en", "/"],
    ["/en/templates", "/templates"],
  ] as const) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(308);
    // The full URL, so a redirect to another origin fails.
    expect(new URL(res.headers()["location"], baseURL).href).toBe(new URL(target, baseURL).href);
  }
});
