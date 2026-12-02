// When the API answers 503 (e.g. the database is down), the pages say so and offer a retry:
// the intake never shows or accepts a waiver built from default terms, and the desk never shows
// a failed load as an empty queue.
import { expect, test, type Page } from "@playwright/test";
import { UI } from "../../src/lib/i18n";
import { apiPaths } from "../../src/shared/api/paths";
import { blockExternalRequests } from "./helpers";

test.beforeEach(async ({ context }) => {
  await blockExternalRequests(context);
});

/** The first GET of `path` answers 503 service_unavailable; later ones reach the server. */
async function failFirst(page: Page, path: string): Promise<void> {
  let calls = 0;
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      if (route.request().method() === "GET" && calls++ === 0) {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Service temporarily unavailable", code: "service_unavailable" }),
        });
      } else {
        await route.continue();
      }
    }
  );
}

test("intake: no waiver until the salon's terms load, then retry", async ({ page }) => {
  await failFirst(page, apiPaths.salon);
  await page.goto("/intake/kumo-atelier?step=4");

  await expect(page.locator("#salon-load-error")).toContainText(UI.en.demo.loadError);
  await expect(page.locator("#waiver-full-text")).not.toContainText("Kumo Pet Atelier");
  await expect(page.locator("#submit-intake-btn")).toBeDisabled();
  await expect(page.locator("#clause-matting-checkbox")).toBeDisabled();
  await expect(page.locator("#clause-cancel-checkbox")).toBeDisabled();
  // No signature can be collected against terms that are not on screen.
  await expect(page.locator("#waiver-signature-canvas")).toHaveCount(0);
  await expect(page.locator("#signature-unavailable")).toBeVisible();

  await page.locator("#salon-retry-btn").click();
  await expect(page.locator("#salon-load-error")).toBeHidden();
  await expect(page.locator("#waiver-full-text")).toContainText("Kumo Pet Atelier");
  await expect(page.locator("#submit-intake-btn")).toBeEnabled();
  await expect(page.locator("#clause-matting-checkbox")).toBeEnabled();
  await expect(page.locator("#waiver-signature-canvas")).toBeVisible();
  await expect(page.locator("#signature-signed-badge")).toHaveCount(0);
});

test("intake: the coat photo and its analysis wait for the AI mode", async ({ page }) => {
  await failFirst(page, apiPaths.salon);
  await page.goto("/intake/kumo-atelier?step=1");
  await expect(page.locator("#salon-load-error")).toContainText(UI.en.demo.loadError);
  await expect(page.locator("#coat-photo-input")).toBeDisabled();
  await expect(page.locator("#step1-continue-btn")).toBeDisabled();
  await page.locator("#salon-retry-btn").click();
  await expect(page.locator("#coat-photo-input")).toBeEnabled();
  await expect(page.locator("#step1-continue-btn")).toBeEnabled();
});

test("intake: a real vaccine document waits for the AI mode; the sample still works", async ({ page }) => {
  await failFirst(page, apiPaths.salon);
  await page.goto("/intake/kumo-atelier?step=3");
  await expect(page.locator("#salon-load-error")).toBeVisible();
  await expect(page.locator("#vaccine-file-input")).toBeDisabled();
  await page.locator("#sample-vaccine-btn").click();
  await expect(page.locator("#step3-continue-btn")).toHaveText(UI.en.intake.continue);

  await page.locator("#salon-retry-btn").click();
  await expect(page.locator("#salon-load-error")).toBeHidden();
  await expect(page.locator("#vaccine-file-input")).toBeEnabled();
});

test("desk: a failed load is an error with a retry, not an empty queue", async ({ page }) => {
  await failFirst(page, apiPaths.intakes);
  await page.goto("/dashboard");

  await expect(page.locator("#dash-load-error")).toContainText(UI.en.demo.loadError);
  await expect(page.locator("#dash-stat-total")).toHaveText("—");

  await page.locator("#dash-retry-btn").click();
  await expect(page.locator("#dash-load-error")).toBeHidden();
  await expect(page.locator("#dash-stat-total")).toHaveText("3");
});
