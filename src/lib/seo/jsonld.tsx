// Structured data (schema.org JSON-LD). Every builder returns a plain object; text comes from
// the same content modules the visible page renders, so they cannot drift apart.
import type { Locale } from "@/lib/types";
import { MARKETING, type QA } from "@/content/marketing";
import { absoluteUrl, CONTENT_UPDATED, SITE_NAME } from "./site";
import { HREFLANG, localizedPath } from "./locales";
import { GENERATOR_TITLE } from "./pages";

type JsonLdObject = Record<string, unknown>;

const ORG_ID = `${absoluteUrl("/")}#organization`;
const WEBSITE_ID = `${absoluteUrl("/")}#website`;

/** Renders one JSON-LD block. `<` is escaped so text can never close the script tag. */
export function JsonLd({ data }: { data: JsonLdObject }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export function organizationLd(): JsonLdObject {
  // Only name and URL until the owner supplies logo, contact and profiles (SEO plan Q6).
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: absoluteUrl("/"),
  };
}

export function websiteLd(locale: Locale): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    url: absoluteUrl(localizedPath(locale, "/")),
    inLanguage: HREFLANG[locale],
    publisher: { "@id": ORG_ID },
  };
}

export function softwareLd(locale: Locale): JsonLdObject {
  const m = MARKETING[locale];
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: SITE_NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    description: m.entityDescription,
    inLanguage: ["en", "zh-Hans", "ja", "ko"],
    url: absoluteUrl(localizedPath(locale, "/")),
    publisher: { "@id": ORG_ID },
    featureList: m.featureList,
    // Only the free generator is priced; no ratings, reviews or paid tiers (SEO plan Q7).
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "CAD",
      description: m.freeGeneratorOffer,
    },
  };
}

export function faqLd(items: QA[]): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export function howToLd(locale: Locale): JsonLdObject {
  const howTo = MARKETING[locale].generatorHowTo;
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: howTo.title,
    inLanguage: HREFLANG[locale],
    step: howTo.steps.map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: s.name,
      text: s.text,
    })),
  };
}

export function webAppLd(locale: Locale): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: GENERATOR_TITLE[locale],
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    isAccessibleForFree: true,
    url: absoluteUrl(localizedPath(locale, "/waiver-generator")),
    inLanguage: HREFLANG[locale],
    offers: { "@type": "Offer", price: "0", priceCurrency: "CAD" },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function webPageLd(input: {
  locale: Locale;
  path: string;
  name: string;
  description: string;
}): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: input.name,
    description: input.description,
    url: absoluteUrl(localizedPath(input.locale, input.path)),
    inLanguage: HREFLANG[input.locale],
    dateModified: CONTENT_UPDATED,
    isPartOf: { "@id": WEBSITE_ID },
  };
}

export function itemListLd(urls: { name: string; path: string }[]): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: urls.map((u, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: u.name,
      url: absoluteUrl(u.path),
    })),
  };
}
