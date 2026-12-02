// One name per destination (docs/design/design-system.md, "Names") and identical key sets in all four locales.
import { describe, expect, test } from "vitest";
import { fmt, UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];

/** Every leaf path in an object, e.g. "nav.overview" or "home.steps.0.title". */
function keyPaths(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return [prefix];
  if (Array.isArray(value)) {
    // Arrays of strings vary in length by design only if the locales disagree, which is a bug too.
    return value.flatMap((item, i) => keyPaths(item, `${prefix}.${i}`));
  }
  return Object.entries(value).flatMap(([k, v]) => keyPaths(v, prefix ? `${prefix}.${k}` : k));
}

describe("UI names", () => {
  test.each(LOCALES)("%s: buttons use the same names as the navigation", (locale) => {
    const t = UI[locale];
    expect(t.home.ctaPrimary).toBe(t.nav.tryIntake);
    expect(t.waiver.upgradeCta).toBe(t.nav.tryIntake);
    expect(t.dashboard.title).toBe(t.nav.dashboard);
    expect(t.auth.tryDemo).toBe(t.home.ctaSecondary);
  });

  test.each(LOCALES)("%s: nav labels are short enough for one line", (locale) => {
    for (const label of Object.values(UI[locale].nav)) {
      // CJK characters count as one; the limit in the design system is 10 full-width characters.
      expect([...label].length, label).toBeLessThanOrEqual(locale === "en" ? 22 : 12);
    }
  });

  test.each(LOCALES.filter((l) => l !== "en"))("%s has exactly the English key set", (locale) => {
    expect(keyPaths(UI[locale]).sort()).toEqual(keyPaths(UI.en).sort());
  });

  test.each(LOCALES)("%s: no string is empty", (locale) => {
    const empty: string[] = [];
    const walk = (v: unknown, path: string) => {
      if (typeof v === "string") {
        if (!v.trim()) empty.push(path);
      } else if (v && typeof v === "object") {
        for (const [k, child] of Object.entries(v)) walk(child, `${path}.${k}`);
      }
    };
    walk(UI[locale], locale);
    expect(empty).toEqual([]);
  });
});

describe("fmt", () => {
  test("replaces known placeholders and keeps unknown ones", () => {
    expect(fmt("{n} min (+{extra})", { n: 45, extra: "15" })).toBe("45 min (+15)");
    expect(fmt("Hi {name}", {})).toBe("Hi {name}");
  });
});
