// U8: the one agreement builder (A2). The intake shows its text, the server rebuilds and stores it.
import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { BREED_OPTIONS } from "@/lib/breeds";
import { fmt, UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { generateSalonWaiverDocument } from "@/lib/waiver-template";
import {
  AGREEMENT_MAX_CHARS,
  AGREEMENT_VERSION,
  buildAgreement,
  type AgreementInput,
  type AgreementPolicy,
} from "@/shared/agreement";

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];

const POLICY: AgreementPolicy = {
  name: "Kumo Pet Atelier",
  city: "Cambie Village, Vancouver, BC",
  cancellationHours: 48,
  noShowFeePercent: 100,
  dematRatePer15Min: 20,
  threeStrikeMattingRule: true,
};

const INPUT: Omit<AgreementInput, "locale"> = {
  salon: POLICY,
  petName: "Yuki",
  petBreedEn: "Pomeranian",
  ownerName: "Ada Owner",
  isSenior: true,
  petAgeYears: 10,
};

const sha256 = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

/**
 * The output of AGREEMENT_VERSION for INPUT. When the wording, the no-show fee string or the
 * builder's arguments change, a hash here changes: bump AGREEMENT_VERSION (src/shared/agreement.ts)
 * and replace this table. A page built for the old version is then asked to reload.
 */
const LOCKED = {
  version: "gs-waiver-2026-12-02",
  sha256: {
    en: "9810ad2d9f6aa1d9944cb3a85f76c89f1d852d49ad37aff446253f093a6329f2",
    zh: "8c5a01dff3390423afd0cbcc642aa0521f2a42eef127c3fbe5e44c33d69b86ac",
    ja: "cb993556af6e7a47499b3d3fce5da18d9137c89a94ee759b1bd541ea288fb022",
    ko: "09ae8e9f1fd28b54f8e120f48638f537a358eea5c376d1ecba4eb6752e61d0d6",
  } satisfies Record<Locale, string>,
};

describe("buildAgreement", () => {
  test.each(LOCALES)("(a) %s: equals the template called with the same terms", (locale) => {
    const built = buildAgreement({ ...INPUT, locale });
    expect(built.version).toBe(AGREEMENT_VERSION);
    expect(built.locale).toBe(locale);
    expect(built.text).toBe(
      generateSalonWaiverDocument({
        locale,
        salonName: POLICY.name,
        city: POLICY.city,
        cancelHours: 48,
        noShowFee: fmt(UI[locale].intake.noShowFeeValue, { percent: 100 }),
        dematFee: 20,
        threeStrike: true,
        seniorClause: true,
        doubleCoat: true,
        latePickup: true,
        petName: "Yuki",
        petBreed: BREED_OPTIONS.find((b) => b.label.en === "Pomeranian")!.label[locale],
        ownerName: "Ada Owner",
      })
    );
  });

  test("(b) names are trimmed; an empty owner name leaves no parent in the header", () => {
    const padded = buildAgreement({ ...INPUT, locale: "en", petName: "  Yuki ", ownerName: " Ada Owner  " });
    expect(padded.text).toBe(buildAgreement({ ...INPUT, locale: "en" }).text);
    const noOwner = buildAgreement({ ...INPUT, locale: "en", ownerName: "   " });
    expect(noOwner.text).not.toContain("Pet Parent:");
    expect(noOwner.text).toContain("Prepared For: Yuki (Pomeranian)");
  });

  test("(c) senior and double-coat clauses follow the shared rules", () => {
    const text = (o: Partial<AgreementInput>) => buildAgreement({ ...INPUT, locale: "en", ...o }).text;
    expect(text({ isSenior: false, petAgeYears: 9 })).toContain("Senior & Special-Needs");
    expect(text({ isSenior: false, petAgeYears: 8 })).not.toContain("Senior & Special-Needs");
    expect(text({ petBreedEn: "Pomeranian" })).toContain("Double-Coated Breeds");
    expect(text({ petBreedEn: "Goldendoodle" })).not.toContain("Double-Coated Breeds");
  });

  test("(d) clauseKey ignores the names and changes with any clause", () => {
    const key = (o: Partial<AgreementInput>, locale: Locale = "en") =>
      buildAgreement({ ...INPUT, locale, ...o }).clauseKey;
    const base = key({});
    expect(key({ petName: "Other", ownerName: "Someone Else", petBreedEn: "Shiba Inu" })).toBe(base);
    expect(key({}, "ja")).not.toBe(base);
    expect(key({ salon: { ...POLICY, cancellationHours: 24 } })).not.toBe(base);
    expect(key({ isSenior: false, petAgeYears: 3 })).not.toBe(base);
    expect(key({ petBreedEn: "Goldendoodle" })).not.toBe(base);
    expect(base).not.toContain("Yuki");
  });

  test("(e) the version is bumped whenever the output changes", () => {
    for (const locale of LOCALES) {
      const hash = sha256(buildAgreement({ ...INPUT, locale }).text);
      if (LOCKED.version === AGREEMENT_VERSION && hash !== LOCKED.sha256[locale]) {
        throw new Error(
          `Agreement wording changed (${locale}): bump AGREEMENT_VERSION and update this table`
        );
      }
    }
    // A bumped version needs a new table too.
    expect(LOCKED.version).toBe(AGREEMENT_VERSION);
  });

  test("(f) the longest salon name and city stay well inside the size limit", () => {
    for (const locale of LOCALES) {
      const built = buildAgreement({
        ...INPUT,
        locale,
        salon: { ...POLICY, name: "N".repeat(80), city: "C".repeat(120) },
        petName: "P".repeat(40),
        ownerName: "O".repeat(80),
      });
      expect(built.text.length).toBeLessThan(AGREEMENT_MAX_CHARS / 2);
    }
  });
});
