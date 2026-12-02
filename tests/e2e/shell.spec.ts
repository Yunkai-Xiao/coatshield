// The site shell from docs/design/design-system.md: the header on a phone, the salon-branded
// intake, the 404 page and visible keyboard focus.
import { expect, test } from "@playwright/test";
import { blockExternalRequests, gotoIntake } from "./helpers";

test.beforeEach(async ({ context }) => {
  await blockExternalRequests(context);
});

test.describe("on a 390px phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of ["/", "/zh", "/templates", "/waiver-generator", "/demo", "/intake/kumo-atelier"]) {
    test(`${path} has no sideways scroll`, async ({ page }) => {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("the menu opens, Esc closes it and focus returns to the button", async ({ page }) => {
    await page.goto("/");
    const button = page.locator("#nav-menu-btn");
    await expect(button).toBeVisible();
    await expect(page.locator("#nav-cta-intake")).toBeHidden();

    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    const panel = page.locator("#mobile-nav");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("link")).toHaveCount(5);

    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();
  });
});

test("the intake is the salon's page: no GroomShield footer or marketing links", async ({ page }) => {
  await gotoIntake(page);
  await expect(page.locator("footer")).toHaveCount(0);
  await expect(page.locator('a[href="/templates"], a[href$="/templates"]')).toHaveCount(0);
  await expect(page.locator("#nav-cta-intake")).toHaveCount(0);
  // The language menu still works in place.
  await page.locator("#lang-menu-btn").click();
  await page.locator("#lang-btn-ko").click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ko");
});

test("an unknown URL answers 404 with the site's own page", async ({ page }) => {
  const res = await page.goto("/this-page-does-not-exist");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await expect(page.locator('a[href="/"]').first()).toBeVisible();
});

test("keyboard focus is visible", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const focused = page.locator(":focus");
  await expect(focused).toHaveCount(1);
  const outline = await focused.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
  });
  expect(outline.style).not.toBe("none");
  expect(outline.width).toBeGreaterThanOrEqual(2);
});

// A1: a filter never leaves a hidden card in the detail panel.
test("the desk's detail panel always shows a card from the filtered list", async ({ page }) => {
  await page.goto("/demo?selected=cs-101");
  await expect(page.locator("#queue-item-cs-101")).toBeVisible();
  const filters = page.locator('[id^="dash-filter-"]');
  const count = await filters.count();
  expect(count).toBeGreaterThan(1);
  for (let i = 0; i < count; i++) {
    // Select cs-101 under "All" (the first filter), then narrow the list.
    await filters.first().click();
    await page.locator("#queue-item-cs-101").click();
    await filters.nth(i).click();
    await expect(filters.nth(i)).toHaveAttribute("aria-pressed", "true");
    const items = page.locator('[id^="queue-item-"]');
    if ((await items.count()) === 0) {
      await expect(page.locator("#dash-empty-filter")).toBeVisible();
      await expect(page.locator("#prep-card-detail")).toHaveCount(0);
      continue;
    }
    const name = ((await page.locator("#prep-card-name").textContent()) ?? "").trim();
    expect(name).not.toBe("");
    await expect(items.filter({ hasText: name })).toHaveCount(1);
    await expect(page.locator('[id^="queue-item-"][aria-current]')).toHaveCount(1);
  }
});
