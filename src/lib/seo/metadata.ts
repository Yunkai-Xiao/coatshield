import type { Metadata } from "next";
import type { Locale } from "@/lib/types";
import { IS_INDEXABLE_DEPLOYMENT, SITE_NAME, SITE_URL } from "./site";
import { languageAlternates, localizedPath, MARKETING_LOCALES, OG_LOCALE } from "./locales";

/** <title> of each language's home page (also the default title in that root layout). */
export const HOME_TITLE: Record<Locale, string> = {
  en: "GroomShield — Pre-Groom Intake & Matting Waivers for Pet Grooming Salons",
  zh: "GroomShield — 宠物美容店到店前预检与开结免责协议（中英日韩四语）",
  ja: "GroomShield — トリミングサロン向け事前受付・毛玉同意書（4言語対応）",
  ko: "GroomShield — 애견미용실 사전 접수·엉킴 동의서 (4개 국어)",
};

/** Root-layout metadata: site URL, title template, verification and robots policy. */
export function baseMetadata(locale: Locale): Metadata {
  const bing = process.env.BING_SITE_VERIFICATION;
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: HOME_TITLE[locale], template: `%s | ${SITE_NAME}` },
    applicationName: SITE_NAME,
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
      other: bing ? { "msvalidate.01": bing } : undefined,
    },
    robots: IS_INDEXABLE_DEPLOYMENT
      ? { index: true, follow: true }
      : { index: false, follow: false },
  };
}

interface PageMetadataInput {
  locale: Locale;
  /** Unprefixed marketing path, e.g. "/" or "/templates/x". */
  path: string;
  title: string;
  description: string;
  /** Use the title as-is instead of the "%s | GroomShield" template. */
  absoluteTitle?: boolean;
}

// src/app/opengraph-image.tsx sits above both root layouts, so the file convention does not
// attach it to their pages automatically; it is referenced explicitly (SEO plan step 14 fallback).
const OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${SITE_NAME} — pre-groom intake and matting waivers for pet grooming salons`,
};

/**
 * Everything a marketing page needs, in one place so no page forgets a field. Open Graph is
 * merged shallowly by Next.js, so the whole object is returned here.
 */
export function buildMetadata({
  locale,
  path,
  title,
  description,
  absoluteTitle,
}: PageMetadataInput): Metadata {
  const url = localizedPath(locale, path);
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      // Share previews show only og:title, so subpages carry the brand like their <title> does.
      title: absoluteTitle ? title : `${title} | ${SITE_NAME}`,
      description,
      url,
      locale: OG_LOCALE[locale],
      alternateLocale: MARKETING_LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      images: [OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}

/** For pages that must stay out of search indexes (intake, dashboard). */
export const NOINDEX: Metadata = { robots: { index: false, follow: false } };
