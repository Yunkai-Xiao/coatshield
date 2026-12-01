// Locale ↔ URL mapping for the indexable marketing pages.
// English is unprefixed (/, /waiver-generator, /templates/...); zh, ja and ko are prefixed
// (/zh, /ja/templates/...). /intake/* and /dashboard keep their client-side locale switcher.
import type { Locale } from "@/lib/types";

export const MARKETING_LOCALES: Locale[] = ["en", "zh", "ja", "ko"];
export const PREFIXED_LOCALES = ["zh", "ja", "ko"] as const;
export type PrefixedLocale = (typeof PREFIXED_LOCALES)[number];

export function isPrefixedLocale(value: string): value is PrefixedLocale {
  return (PREFIXED_LOCALES as readonly string[]).includes(value);
}

/** hreflang values; the existing Chinese copy is Simplified. */
export const HREFLANG: Record<Locale, string> = { en: "en", zh: "zh-Hans", ja: "ja", ko: "ko" };
export const HTML_LANG: Record<Locale, string> = HREFLANG;
export const OG_LOCALE: Record<Locale, string> = {
  en: "en_US",
  zh: "zh_CN",
  ja: "ja_JP",
  ko: "ko_KR",
};

/** `path` is an unprefixed marketing path starting with "/". */
export function localizedPath(locale: Locale, path: string): string {
  if (locale === "en") return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Removes a leading /zh, /ja or /ko segment; "/" if nothing is left. */
export function stripLocalePrefix(pathname: string): string {
  const match = pathname.match(/^\/(zh|ja|ko)(?=\/|$)/);
  if (!match) return pathname || "/";
  const rest = pathname.slice(match[0].length);
  return rest === "" ? "/" : rest;
}

/** True for the indexable marketing pages (given an unprefixed path). */
export function isMarketingPath(unprefixedPath: string): boolean {
  return (
    unprefixedPath === "/" ||
    unprefixedPath === "/waiver-generator" ||
    unprefixedPath === "/templates" ||
    unprefixedPath.startsWith("/templates/")
  );
}

/**
 * The locale a URL itself determines: the prefix if there is one, "en" for an unprefixed
 * marketing page, and null elsewhere (intake and dashboard use the stored preference).
 */
export function routeLocaleFromPathname(pathname: string): Locale | null {
  const match = pathname.match(/^\/(zh|ja|ko)(?=\/|$)/);
  if (match) return match[1] as Locale;
  return isMarketingPath(pathname) ? "en" : null;
}

/** hreflang → relative URL for every language version of `path` (x-default = English). */
export function languageAlternates(path: string): Record<string, string> {
  return {
    en: localizedPath("en", path),
    "zh-Hans": localizedPath("zh", path),
    ja: localizedPath("ja", path),
    ko: localizedPath("ko", path),
    "x-default": localizedPath("en", path),
  };
}
