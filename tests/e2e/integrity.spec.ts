// Waiver and vaccine integrity in a real browser (A2 + F1): the desk shows the agreement as it was
// signed, a changed or tampered agreement is refused, a typed signature is the owner's name, and a
// vaccine record comes only from a server-issued, single-use, per-visitor check, read for today's
// date on both screens. Invented test data only.
import { expect, test, type Page } from "@playwright/test";
import { UI } from "../../src/lib/i18n";
import { apiPaths } from "../../src/shared/api/paths";
import { BASE_URL, blockExternalRequests, drawSignature, gotoIntake, signedIntakeBody } from "./helpers";

const SEEDS = ["cs-101", "cs-102", "cs-103"];
const SAMPLE_VACCINE = { rabiesExpiry: "2028-06-15", dhppExpiry: "2027-06-15", confidence: 0.97 };

interface Card {
  id: string;
  ownerName: string;
  vaccine: { status: string; rabiesExpiry: string; dhppExpiry: string; confidence: number };
  waiver: {
    signedByName: string;
    signatureMethod?: string;
    signatureDataUrl: string;
    agreementText?: string;
    agreementCheck: string;
  };
}

test.beforeEach(async ({ context }) => {
  await blockExternalRequests(context);
});

/** Clicks from step 1 to step 4 with the prefilled sample, skipping the vaccine upload. */
async function toStep4(page: Page) {
  await page.locator("#step1-continue-btn").click();
  await expect(page.locator("#step2-continue-btn")).toBeVisible();
  await page.locator("#step2-continue-btn").click();
  await page.locator("#step3-continue-btn").click();
  await expect(page.locator("#submit-intake-btn")).toBeVisible();
}

/** Fills the owner details and ticks every clause shown. */
async function fillAndTick(page: Page, ownerName: string) {
  await page.locator("#owner-name").fill(ownerName);
  await page.locator("#owner-phone").fill("604-555-0177");
  await page.locator("#clause-matting-checkbox").check();
  await page.locator("#clause-cancel-checkbox").check();
  const senior = page.locator("#clause-senior-checkbox");
  if (await senior.isVisible()) await senior.check();
}

function countIntakePosts(page: Page): () => number {
  let posts = 0;
  page.on("request", (r) => {
    if (r.method() === "POST" && new URL(r.url()).pathname === apiPaths.intakes) posts += 1;
  });
  return () => posts;
}

async function listCards(request: Page["request"]): Promise<Card[]> {
  return (await (await request.get(apiPaths.intakes)).json()).intakes as Card[];
}

test("E1 the desk shows the agreement as signed, after the salon changes its policy", async ({ page }) => {
  await gotoIntake(page);
  await page.locator("#lang-menu-btn").click();
  await page.locator("#lang-btn-zh").click();
  await toStep4(page);
  await fillAndTick(page, "E2E 签署人 林");
  await drawSignature(page);
  await page.locator("#submit-intake-btn").click();
  await expect(page.locator("#success-view-dashboard")).toBeVisible();
  await expect(page.locator("#receipt-agreement-ref")).toBeVisible();

  await page.locator("#receipt-view-signed-btn").click();
  const receiptText = await page.locator("#receipt-agreement-text").textContent();
  expect(receiptText).toContain("48");

  // The salon changes its cancellation window after the owner signed.
  const put = await page.request.put(apiPaths.salon, { data: { cancellationHours: 24 } });
  expect(put.status()).toBe(200);

  await page.locator("#success-view-dashboard").click();
  await page.locator("#view-signed-btn").click();
  const doc = page.locator("#signed-waiver-doc");
  await expect(doc).toBeVisible();
  expect(await doc.textContent()).toBe(receiptText);
  await expect(doc).toHaveAttribute("lang", "zh-Hans");
  await expect(page.locator("#signed-doc-legacy-note")).toHaveCount(0);
  await expect(page.locator("#signed-doc-mismatch-note")).toHaveCount(0);
});

test("E2 a policy change while the owner is on step 4 is refused, then accepted after re-signing", async ({ page }) => {
  await gotoIntake(page);
  await toStep4(page);
  await fillAndTick(page, "E2E Policy Owner");
  await drawSignature(page);
  await expect(page.locator("#signature-signed-badge")).toBeVisible();

  const put = await page.request.put(apiPaths.salon, { data: { cancellationHours: 24 } });
  expect(put.status()).toBe(200);

  await page.locator("#submit-intake-btn").click();
  await expect(page.getByText(UI.en.intake.errAgreementChanged)).toBeVisible();
  await expect(page.locator("#waiver-full-text")).toContainText("at least 24 hours notice");
  await expect(page.locator("#clause-matting-checkbox")).not.toBeChecked();
  await expect(page.locator("#clause-cancel-checkbox")).not.toBeChecked();
  await expect(page.locator("#signature-signed-badge")).toHaveCount(0);
  await expect(page.locator("#owner-name")).toHaveValue("E2E Policy Owner");

  await fillAndTick(page, "E2E Policy Owner");
  await drawSignature(page);
  await page.locator("#submit-intake-btn").click();
  const link = page.locator("#success-view-dashboard");
  await expect(link).toBeVisible();
  const id = new URL((await link.getAttribute("href")) ?? "", "http://x").searchParams.get("selected");
  const card = (await listCards(page.request)).find((c) => c.id === id)!;
  expect(card.waiver.agreementText).toContain("at least 24 hours notice");
  expect(card.waiver.agreementCheck).toBe("ok");
});

test("E3 a tampered agreement text is refused by the API", async ({ request }) => {
  const body = await signedIntakeBody(request);
  const waiver = body.waiver as { agreementText: string };
  expect(waiver.agreementText).toContain("48 hours");
  waiver.agreementText = waiver.agreementText.replace("48 hours", "4 hours");
  const res = await request.post(apiPaths.intakes, { data: body });
  expect(res.status()).toBe(409);
  expect((await res.json()).code).toBe("agreement_changed");
  expect((await listCards(request)).map((c) => c.id)).toEqual(SEEDS);
});

test("E4 a typed signature is the owner's name", async ({ page }) => {
  const owner = "E2E Typed Owner";
  await gotoIntake(page);
  await toStep4(page);
  await page.locator("#signature-mode-type").click();
  await expect(page.locator("#signature-typed-name")).toHaveCount(0);
  const preview = page.locator("#signature-typed-preview");
  await expect(preview).toHaveText(UI.en.intake.sigTypedEmpty);
  await expect(page.locator("#signature-signed-badge")).toHaveCount(0);

  await fillAndTick(page, owner);
  await expect(preview).toHaveText(owner);
  await expect(page.locator("#signature-signed-badge")).toBeVisible();
  await page.locator("#submit-intake-btn").click();
  const link = page.locator("#success-view-dashboard");
  await expect(link).toBeVisible();
  await expect(page.locator("#receipt-typed-signature")).toHaveText(owner);
  const id = new URL((await link.getAttribute("href")) ?? "", "http://x").searchParams.get("selected");

  const card = (await listCards(page.request)).find((c) => c.id === id)!;
  expect(card.waiver).toMatchObject({ signedByName: owner, signatureMethod: "typed", signatureDataUrl: "" });

  await link.click();
  await expect(page.locator("#signed-typed-signature")).toHaveText(owner);

  // A body that names another signer is stored with the owner's name.
  const direct = await page.request.post(apiPaths.intakes, {
    data: await signedIntakeBody(page.request, { ownerName: "E2E Direct Owner" }),
  });
  expect(direct.status()).toBe(201);
  expect((await direct.json()).intake.waiver.signedByName).toBe("E2E Direct Owner");
});

test("E5 tampered vaccine dates and confidence are ignored", async ({ request }) => {
  const verified = await request.post(apiPaths.verifyVaccine, { data: {} });
  expect(verified.status()).toBe(200);
  const { verification } = await verified.json();

  const lying = { status: "verified", rabiesExpiry: "2099-01-01", dhppExpiry: "2099-01-01", confidence: 1 };
  const res = await request.post(apiPaths.intakes, {
    data: await signedIntakeBody(request, { vaccineVerificationId: verification.id, vaccine: lying }),
  });
  expect(res.status()).toBe(201);
  const id = (await res.json()).intake.id;

  const onlyClaim = await request.post(apiPaths.intakes, {
    data: await signedIntakeBody(request, { vaccine: lying }),
  });
  expect(onlyClaim.status()).toBe(201);
  const claimId = (await onlyClaim.json()).intake.id;

  const cards = await listCards(request);
  expect(cards.find((c) => c.id === id)!.vaccine).toMatchObject(SAMPLE_VACCINE);
  expect(cards.find((c) => c.id === claimId)!.vaccine.status).toBe("missing");
});

test("E6 a verification is single-use and private", async ({ request, playwright }) => {
  const issue = async () => (await (await request.post(apiPaths.verifyVaccine, { data: {} })).json()).verification.id;
  const first = await issue();
  expect((await request.post(apiPaths.intakes, { data: await signedIntakeBody(request, { vaccineVerificationId: first }) })).status()).toBe(201);
  const countAfterFirst = (await listCards(request)).length;

  const again = await request.post(apiPaths.intakes, {
    data: await signedIntakeBody(request, { vaccineVerificationId: first }),
  });
  expect(again.status()).toBe(409);
  expect((await again.json()).code).toBe("vaccine_verification_unavailable");

  // Another visitor cannot use this visitor's check, and trying does not use it up.
  const second = await issue();
  const other = await playwright.request.newContext({ baseURL: BASE_URL });
  try {
    const stolen = await other.post(apiPaths.intakes, {
      data: await signedIntakeBody(other, { vaccineVerificationId: second }),
    });
    expect(stolen.status()).toBe(409);
    expect((await stolen.json()).code).toBe("vaccine_verification_unavailable");
    expect((await listCards(other)).map((c) => c.id)).toEqual(SEEDS);
  } finally {
    await other.dispose();
  }
  expect((await listCards(request)).length).toBe(countAfterFirst);
  const own = await request.post(apiPaths.intakes, {
    data: await signedIntakeBody(request, { vaccineVerificationId: second }),
  });
  expect(own.status()).toBe(201);
});

test("E7 expired dates read Expired on the intake and the desk", async ({ page }) => {
  const d = UI.en.dashboard;
  await page.clock.setFixedTime(new Date("2029-01-01T12:00:00Z"));
  await gotoIntake(page);
  await page.locator("#step1-continue-btn").click();
  await expect(page.locator("#step2-continue-btn")).toBeVisible();
  await page.locator("#step2-continue-btn").click();
  await page.locator("#sample-vaccine-btn").click();
  const result = page.locator("#vaccine-result");
  await expect(result).toContainText(d.vaxExpired);
  await expect(result).toContainText("2028-06-15 (expired)");
  await expect(page.locator("#vaccine-expired-note")).toBeVisible();

  const vaccines = page.locator('section[aria-labelledby="block-vaccines"] .flag-list');
  await page.goto("/demo?selected=cs-101");
  await expect(vaccines).toHaveText(d.vaxExpired);
  await expect(page.locator("#dash-stat-verified")).toHaveText("0");

  await page.clock.setFixedTime(new Date("2026-12-05T12:00:00Z"));
  await page.goto("/demo?selected=cs-103");
  await expect(vaccines).toHaveText(d.vaxExpiring);
  await page.goto("/demo?selected=cs-101");
  await expect(vaccines).toHaveText(d.vaxVerified);
  await expect(page.locator("#vaccine-checked-line")).toContainText("Checked by the server on");
});

test("E8 an old card is labelled as a reconstruction; an edited or damaged one as a mismatch", async ({ page }) => {
  let mode: "not_stored" | "mismatch" | "damaged" = "not_stored";
  await page.route(
    (url) => url.pathname === apiPaths.intakes,
    async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const response = await route.fetch();
      const json = await response.json();
      for (const card of json.intakes as Card[]) {
        if (card.id !== "cs-101") continue;
        if (mode === "not_stored") {
          const w = card.waiver as Record<string, unknown>;
          for (const key of ["agreementText", "agreementVersion", "agreementLocale", "agreementSha256", "signatureMethod"]) {
            delete w[key];
          }
        }
        if (mode === "damaged") {
          // A recent card whose text was lost and whose hash is not even a string.
          const w = card.waiver as Record<string, unknown>;
          delete w.agreementText;
          w.agreementSha256 = 123;
        }
        card.waiver.agreementCheck = mode === "damaged" ? "mismatch" : mode;
      }
      await route.fulfill({ response, json });
    }
  );

  await page.goto("/demo?selected=cs-101");
  await page.locator("#view-signed-btn").click();
  await expect(page.locator("#signed-doc-legacy-note")).toHaveText(UI.en.dashboard.signedDocLegacy);
  await expect(page.locator("#signed-waiver-doc")).toContainText("Kumo Pet Atelier");
  await expect(page.locator("#signed-doc-mismatch-note")).toHaveCount(0);

  mode = "mismatch";
  await page.reload();
  await page.locator("#view-signed-btn").click();
  await expect(page.locator("#signed-doc-mismatch-note")).toHaveText(UI.en.dashboard.signedDocMismatch);
  await expect(page.locator("#signed-doc-legacy-note")).toHaveCount(0);

  // No text to show and no rebuild passed off as the original: only the warning.
  mode = "damaged";
  await page.reload();
  await page.locator("#view-signed-btn").click();
  await expect(page.locator("#signed-doc-mismatch-note")).toBeVisible();
  await expect(page.locator("#signed-doc-legacy-note")).toHaveCount(0);
  await expect(page.locator("#signed-waiver-doc")).toHaveCount(0);
  await expect(page.locator("#prep-card-detail")).toContainText("Claire Henderson");
});

test("E9 switching the language on step 4 clears the consent", async ({ page }) => {
  await gotoIntake(page);
  await toStep4(page);
  await fillAndTick(page, "E2E Language Owner");
  await drawSignature(page);
  await expect(page.locator("#signature-signed-badge")).toBeVisible();

  await page.locator("#lang-menu-btn").click();
  await page.locator("#lang-btn-ja").click();
  await expect(page.locator("#clause-matting-checkbox")).not.toBeChecked();
  await expect(page.locator("#clause-cancel-checkbox")).not.toBeChecked();
  await expect(page.locator("#signature-signed-badge")).toHaveCount(0);
  await expect(page.locator("#agreement-updated-note")).toHaveText(UI.ja.intake.agreementUpdated);
  await expect(page.locator("#owner-name")).toHaveValue("E2E Language Owner");

  const posts = countIntakePosts(page);
  await page.locator("#submit-intake-btn").click();
  await expect(page.getByText(UI.ja.intake.errClauses)).toBeVisible();
  expect(posts()).toBe(0);
});
