import { describe, expect, test } from "vitest";
import type { Locale } from "@/lib/types";
import { clause, fullAgreement, PLACEHOLDERS, type ClauseKey } from "@/lib/seo/template-text";

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];
const KEYS: ClauseKey[] = ["matting", "cancellation", "senior", "doubleCoat"];

describe.each(LOCALES)("template text (%s)", (locale) => {
  test.each(KEYS)("clause %s has a heading and a body", (key) => {
    const { heading, body } = clause(locale, key);
    expect(heading.length).toBeGreaterThan(0);
    expect(heading).not.toMatch(/^\d/);
    expect(body.length).toBeGreaterThan(0);
  });

  test("the four bodies differ", () => {
    const bodies = KEYS.map((key) => clause(locale, key).body);
    expect(new Set(bodies).size).toBe(4);
  });

  test("the full agreement contains every heading and the salon placeholder", () => {
    const full = fullAgreement(locale);
    for (const key of KEYS) expect(full).toContain(clause(locale, key).heading);
    expect(full).toContain(PLACEHOLDERS[locale].salonName);
  });
});
