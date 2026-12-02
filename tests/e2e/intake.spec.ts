// The pet parent's check-in, end to end in a real browser, in English and 中文, and the hand-over
// of the new card to the groomer desk. Invented test data only.
import { expect, test } from "@playwright/test";
import { UI } from "../../src/lib/i18n";
import { apiPaths } from "../../src/shared/api/paths";
import { blockExternalRequests, drawSignature, gotoIntake, signedIntakeBody, trackExternalRequests } from "./helpers";

interface ListedIntake {
  id: string;
  clientLocale: string;
  ownerName: string;
  status: string;
  assessment: { mattingRisk: string };
  vaccine: { providerUsed: string; clinicName: string; verifiedAt?: string };
  waiver: {
    signatureDataUrl: string;
    signedByName: string;
    agreementCheck: string;
    agreementLocale?: string;
  };
}

test.beforeEach(async ({ context }) => {
  await blockExternalRequests(context);
});

const CASES = [
  { locale: "en", ownerName: "E2E Visitor Avery" },
  { locale: "zh", ownerName: "E2E 访客 小林" },
] as const;

for (const { locale, ownerName } of CASES) {
  test(`intake happy path (${locale})`, async ({ page, request }) => {
    const external = trackExternalRequests(page);
    await gotoIntake(page);

    if (locale === "zh") {
      await page.locator("#lang-menu-btn").click();
      await page.locator("#lang-btn-zh").click();
    }
    await expect(page.locator("#intake-step-tab-1")).toHaveText(UI[locale].intake.step1);

    // Step 1 runs the coat check on the prefilled sample; step 2 appears when it is done.
    await page.locator("#step1-continue-btn").click();
    await expect(page.locator("#step2-continue-btn")).toBeVisible();
    await page.locator("#step2-continue-btn").click();

    // The step 3 button changes from "skip" to "continue" once the sample receipt is loaded.
    await page.locator("#sample-vaccine-btn").click();
    await expect(page.locator("#step3-continue-btn")).toHaveText(UI[locale].intake.continue);
    await page.locator("#step3-continue-btn").click();

    await page.locator("#owner-name").fill(ownerName);
    await page.locator("#owner-phone").fill("604-555-0142");
    await drawSignature(page);
    await expect(page.locator("#signature-signed-badge")).toBeVisible();

    // Consent is never pre-ticked: sending without the ticks shows an error and posts nothing.
    const matting = page.locator("#clause-matting-checkbox");
    const cancel = page.locator("#clause-cancel-checkbox");
    await expect(matting).not.toBeChecked();
    await expect(cancel).not.toBeChecked();
    let posts = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && new URL(r.url()).pathname === apiPaths.intakes) posts += 1;
    });
    await page.locator("#submit-intake-btn").click();
    await expect(page.getByText(UI[locale].intake.errClauses)).toBeVisible();
    expect(posts).toBe(0);

    await matting.check();
    await cancel.check();
    // The senior clause appears only for senior or 9+ pets; tick it when the sample is one.
    const senior = page.locator("#clause-senior-checkbox");
    if (await senior.isVisible()) await senior.check();
    const sent = page.waitForRequest((r) => r.method() === "POST" && new URL(r.url()).pathname === apiPaths.intakes);
    await page.locator("#submit-intake-btn").click();
    // The body references the server's vaccine check; it carries no vaccine claim of its own (F1).
    const body = (await sent).postDataJSON();
    expect(body).not.toHaveProperty("vaccine");
    expect(body.vaccineVerificationId).toMatch(/^vv-[0-9a-f]{32}$/);
    expect(body.waiver).not.toHaveProperty("signedByName");
    const link = page.locator("#success-view-dashboard");
    await expect(link).toBeVisible();
    const id = new URL((await link.getAttribute("href")) ?? "", "http://x").searchParams.get("selected");
    expect(id).toMatch(/^cs-[a-z0-9]{10}$/);

    // Same cookies as the page: the visitor's own sandbox.
    const mine = (await (await page.request.get(apiPaths.intakes)).json()).intakes as ListedIntake[];
    const card = mine.find((i) => i.id === id);
    expect(card).toBeDefined();
    expect(card).toMatchObject({
      clientLocale: locale,
      ownerName,
      status: "call_needed",
      assessment: { mattingRisk: "high" },
      vaccine: { providerUsed: "demo" },
    });
    // vaccine.status is not asserted: it depends on today's date against the sample's fixed dates.
    expect(card!.vaccine.clinicName).toContain("Vancouver Westside");
    expect(card!.waiver.signatureDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(card!.waiver.agreementCheck).toBe("ok");
    expect(card!.waiver.agreementLocale).toBe(locale);
    expect(card!.waiver.signedByName).toBe(ownerName);
    expect(typeof card!.vaccine.verifiedAt).toBe("string");

    // A client without the visitor's cookie sees only the seed cards.
    const others = (await (await request.get(apiPaths.intakes)).json()).intakes as ListedIntake[];
    expect(others.map((i) => i.id)).toEqual(["cs-101", "cs-102", "cs-103"]);

    // A second, newer card in the same sandbox: the desk lists it first and would show it by
    // default, so the detail panel proves that `?selected=` picks the original card.
    const newerOwner = `E2E Newer Owner ${locale}`;
    const newer = await page.request.post(apiPaths.intakes, {
      data: await signedIntakeBody(page.request, { ownerName: newerOwner }),
    });
    expect(newer.status()).toBe(201);
    const newerId = (await newer.json()).intake.id as string;

    await link.click();
    await expect(page).toHaveURL(new RegExp(`/demo\\?selected=${id}$`));
    await expect(page.locator(`#queue-item-${newerId}`)).toBeVisible();
    await expect(page.locator(`#queue-item-${id}`)).toBeVisible();
    await expect(page.locator("#prep-card-detail")).toContainText(ownerName);
    await expect(page.locator("#prep-card-detail")).not.toContainText(newerOwner);

    expect(external).toEqual([]);
  });
}

/** Clicks from step 1 to step 4 with the prefilled sample, skipping the vaccine upload. */
async function toStep4(page: import("@playwright/test").Page) {
  await page.locator("#step1-continue-btn").click();
  await expect(page.locator("#step2-continue-btn")).toBeVisible();
  await page.locator("#step2-continue-btn").click();
  await page.locator("#step3-continue-btn").click();
  await expect(page.locator("#submit-intake-btn")).toBeVisible();
}

function countIntakePosts(page: import("@playwright/test").Page): () => number {
  let posts = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === apiPaths.intakes) posts += 1;
  });
  return () => posts;
}

test("a tap on the empty signature pad is not a signature", async ({ page }) => {
  await gotoIntake(page);
  await toStep4(page);
  const posts = countIntakePosts(page);
  await page.locator("#owner-name").fill("E2E Tap Owner");
  await page.locator("#owner-phone").fill("604-555-0199");
  await page.locator("#clause-matting-checkbox").check();
  await page.locator("#clause-cancel-checkbox").check();
  await page.locator("#waiver-signature-canvas").click({ position: { x: 60, y: 40 } });
  await expect(page.locator("#signature-signed-badge")).toHaveCount(0);
  await page.locator("#submit-intake-btn").click();
  await expect(page.getByText(UI.en.intake.errSignature)).toBeVisible();
  expect(posts()).toBe(0);
});

test("'Submit another pet' starts a fresh intake: no ticks, no signature, no owner details", async ({ page }) => {
  await gotoIntake(page);
  await toStep4(page);
  await page.locator("#owner-name").fill("E2E First Owner");
  await page.locator("#owner-phone").fill("604-555-0111");
  await page.locator("#clause-matting-checkbox").check();
  await page.locator("#clause-cancel-checkbox").check();
  await drawSignature(page);
  await page.locator("#submit-intake-btn").click();
  await expect(page.locator("#success-view-dashboard")).toBeVisible();

  await page.locator("#success-submit-another").click();
  await expect(page.locator("#intake-step-tab-1")).toHaveAttribute("aria-current", "step");
  await toStep4(page);
  await expect(page.locator("#clause-matting-checkbox")).not.toBeChecked();
  await expect(page.locator("#clause-cancel-checkbox")).not.toBeChecked();
  await expect(page.locator("#signature-signed-badge")).toHaveCount(0);
  await expect(page.locator("#owner-name")).toHaveValue("");

  // Ticks and contact details alone are not enough: the first pet's signature is gone.
  const posts = countIntakePosts(page);
  await page.locator("#owner-name").fill("E2E Second Owner");
  await page.locator("#owner-phone").fill("604-555-0122");
  await page.locator("#clause-matting-checkbox").check();
  await page.locator("#clause-cancel-checkbox").check();
  await page.locator("#submit-intake-btn").click();
  await expect(page.getByText(UI.en.intake.errSignature)).toBeVisible();
  expect(posts()).toBe(0);
});

test("choosing another sample pet drops the previous pet's vaccine record", async ({ page }) => {
  await gotoIntake(page);
  await page.locator("#step1-continue-btn").click();
  await page.locator("#step2-continue-btn").click();
  await page.locator("#sample-vaccine-btn").click();
  await expect(page.locator("#step3-continue-btn")).toHaveText(UI.en.intake.continue);

  await page.locator("#intake-step-tab-1").click();
  await page.locator("#sample-dog-mochi").click();
  await page.locator("#intake-step-tab-3").click();
  await expect(page.locator("#step3-continue-btn")).toHaveText(UI.en.intake.skipVaccine);
});

test("an empty pet name stops on step 1 with its own message", async ({ page }) => {
  await gotoIntake(page);
  await page.locator("#pet-name").fill("");
  await page.locator("#step1-continue-btn").click();
  await expect(page.getByText(UI.en.intake.errPetName)).toBeVisible();
  await expect(page.locator("#intake-step-tab-1")).toHaveAttribute("aria-current", "step");
  await expect(page.locator("#pet-name")).toBeFocused();
});
