import { describe, expect, test } from "vitest";
import {
  isMarketingPath,
  isPrefixedLocale,
  languageAlternates,
  localizedPath,
  routeLocaleFromPathname,
  stripLocalePrefix,
} from "@/lib/seo/locales";

describe("locales", () => {
  test("localizedPath", () => {
    expect(localizedPath("en", "/")).toBe("/");
    expect(localizedPath("en", "/templates")).toBe("/templates");
    expect(localizedPath("zh", "/")).toBe("/zh");
    expect(localizedPath("ja", "/templates/x")).toBe("/ja/templates/x");
  });

  test("stripLocalePrefix", () => {
    expect(stripLocalePrefix("/zh")).toBe("/");
    expect(stripLocalePrefix("/zh/templates/x")).toBe("/templates/x");
    expect(stripLocalePrefix("/zhongwen")).toBe("/zhongwen");
    expect(stripLocalePrefix("")).toBe("/");
    expect(stripLocalePrefix("/templates")).toBe("/templates");
  });

  test("isMarketingPath", () => {
    expect(isMarketingPath("/")).toBe(true);
    expect(isMarketingPath("/waiver-generator")).toBe(true);
    expect(isMarketingPath("/templates")).toBe(true);
    expect(isMarketingPath("/templates/dog-grooming-matting-waiver")).toBe(true);
    expect(isMarketingPath("/dashboard")).toBe(false);
    expect(isMarketingPath("/intake/kumo-atelier")).toBe(false);
  });

  test("routeLocaleFromPathname", () => {
    expect(routeLocaleFromPathname("/")).toBe("en");
    expect(routeLocaleFromPathname("/ko/templates")).toBe("ko");
    expect(routeLocaleFromPathname("/zh")).toBe("zh");
    expect(routeLocaleFromPathname("/intake/x")).toBeNull();
  });

  test("languageAlternates", () => {
    const alt = languageAlternates("/templates");
    expect(Object.keys(alt).sort()).toEqual(["en", "ja", "ko", "x-default", "zh-Hans"]);
    expect(alt["x-default"]).toBe(alt.en);
    expect(alt["zh-Hans"]).toBe("/zh/templates");
  });

  test("isPrefixedLocale", () => {
    expect(isPrefixedLocale("zh")).toBe(true);
    expect(isPrefixedLocale("ko")).toBe(true);
    expect(isPrefixedLocale("en")).toBe(false);
    expect(isPrefixedLocale("fr")).toBe(false);
  });
});
