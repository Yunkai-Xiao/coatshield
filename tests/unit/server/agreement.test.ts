import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { checkAgreement, sealAgreement, sha256Hex } from "@/server/agreement";
import { DEMO_SALON, DEMO_SEED_INTAKES } from "@/server/demo/seed-data";
import { buildAgreement } from "@/shared/agreement";
import { FIXTURE_POLICY } from "../../helpers/fixtures";

const built = buildAgreement({
  salon: FIXTURE_POLICY,
  locale: "ko",
  petName: "Yuzu",
  petBreedEn: "Maltese",
  ownerName: "박민지",
  isSenior: true,
  petAgeYears: 12,
});

describe("server agreement", () => {
  test("sha256Hex hashes UTF-8", () => {
    expect(sha256Hex("한국어 ✓")).toBe(createHash("sha256").update(Buffer.from("한국어 ✓", "utf8")).digest("hex"));
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });

  test("sealAgreement stores the text, version, locale and hash", () => {
    expect(sealAgreement(built)).toEqual({
      agreementText: built.text,
      agreementVersion: built.version,
      agreementLocale: "ko",
      agreementSha256: sha256Hex(built.text),
    });
  });

  test("checkAgreement: ok, mismatch after one changed character or a changed hash, not_stored", () => {
    const sealed = sealAgreement(built);
    expect(checkAgreement(sealed)).toBe("ok");
    const oneChar = sealed.agreementText.replace("48", "24");
    expect(oneChar).not.toBe(sealed.agreementText);
    expect(checkAgreement({ ...sealed, agreementText: oneChar })).toBe("mismatch");
    expect(checkAgreement({ ...sealed, agreementSha256: "f".repeat(64) })).toBe("mismatch");
    expect(checkAgreement({ ...sealed, agreementSha256: undefined })).toBe("mismatch");
    expect(checkAgreement({})).toBe("not_stored");
  });

  test("checkAgreement: a missing half or a damaged value is mismatch, never not_stored or a throw", () => {
    const sealed = sealAgreement(built);
    expect(checkAgreement({ agreementSha256: sealed.agreementSha256 })).toBe("mismatch");
    const damaged = (fields: Record<string, unknown>) => checkAgreement(fields as never);
    expect(damaged({ ...sealed, agreementText: null })).toBe("mismatch");
    expect(damaged({ ...sealed, agreementText: { text: "x" } })).toBe("mismatch");
    expect(damaged({ ...sealed, agreementSha256: null })).toBe("mismatch");
  });
});

describe("U29 seed cards", () => {
  test("FIXTURE_POLICY equals the demo salon's agreement terms", () => {
    expect(FIXTURE_POLICY).toEqual({
      name: DEMO_SALON.name,
      city: DEMO_SALON.city,
      cancellationHours: DEMO_SALON.cancellationHours,
      noShowFeePercent: DEMO_SALON.noShowFeePercent,
      dematRatePer15Min: DEMO_SALON.dematRatePer15Min,
      threeStrikeMattingRule: DEMO_SALON.threeStrikeMattingRule,
    });
  });

  test("every seed card stores the builder's agreement for the demo salon, and it checks ok", () => {
    for (const seed of DEMO_SEED_INTAKES) {
      const expected = buildAgreement({
        salon: DEMO_SALON,
        locale: seed.clientLocale,
        petName: seed.petName,
        petBreedEn: seed.petBreed,
        ownerName: seed.ownerName,
        isSenior: seed.temperament.isSenior,
        petAgeYears: seed.petAgeYears,
      });
      expect(seed.waiver.agreementText).toBe(expected.text);
      expect(seed.waiver.agreementLocale).toBe(seed.clientLocale);
      expect(checkAgreement(seed.waiver)).toBe("ok");
      expect(seed.vaccine.verifiedAt).toBe(new Date(seed.createdAt).toISOString());
      // Seed signatures stay drawn images.
      expect(seed.waiver.signatureMethod).toBeUndefined();
      expect(seed.waiver.signatureDataUrl).toMatch(/^data:image\//);
    }
  });
});
