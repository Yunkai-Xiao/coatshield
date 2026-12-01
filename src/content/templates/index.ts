// Template pages: which clause each slug shows, related links, and per-locale copy.
// Server-only, like src/content/marketing.
import type { Locale } from "@/lib/types";
import { TEMPLATE_SLUGS, type TemplateCopy, type TemplateCopySet, type TemplateSlug } from "./types";
import { copyEn } from "./copy.en";
import { copyZh } from "./copy.zh";
import { copyJa } from "./copy.ja";
import { copyKo } from "./copy.ko";

export { TEMPLATE_SLUGS };
export type { TemplateCopy, TemplateSlug };

export type TemplateKind = "matting" | "cancellation" | "senior" | "doubleCoat" | "full" | "bilingual";

export const TEMPLATES: Record<TemplateSlug, { kind: TemplateKind; related: TemplateSlug[] }> = {
  "dog-grooming-matting-waiver": {
    kind: "matting",
    related: ["dog-grooming-cancellation-policy", "dog-grooming-waiver-template", "double-coat-shave-waiver"],
  },
  "dog-grooming-cancellation-policy": {
    kind: "cancellation",
    related: ["dog-grooming-matting-waiver", "dog-grooming-waiver-template", "senior-dog-grooming-release-form"],
  },
  "senior-dog-grooming-release-form": {
    kind: "senior",
    related: ["dog-grooming-waiver-template", "dog-grooming-matting-waiver", "double-coat-shave-waiver"],
  },
  "double-coat-shave-waiver": {
    kind: "doubleCoat",
    related: ["dog-grooming-matting-waiver", "dog-grooming-waiver-template", "senior-dog-grooming-release-form"],
  },
  "dog-grooming-waiver-template": {
    kind: "full",
    related: ["dog-grooming-matting-waiver", "dog-grooming-cancellation-policy", "bilingual-pet-grooming-waiver"],
  },
  "bilingual-pet-grooming-waiver": {
    kind: "bilingual",
    related: ["dog-grooming-waiver-template", "dog-grooming-matting-waiver", "dog-grooming-cancellation-policy"],
  },
};

const COPY: Record<Locale, TemplateCopySet> = { en: copyEn, zh: copyZh, ja: copyJa, ko: copyKo };

export function getTemplateCopy(locale: Locale, slug: TemplateSlug): TemplateCopy {
  return COPY[locale][slug];
}

export function isTemplateSlug(value: string): value is TemplateSlug {
  return (TEMPLATE_SLUGS as readonly string[]).includes(value);
}

/** The second language shown on each locale's bilingual page (English pairs with Chinese). */
export const BILINGUAL_PAIR: Record<Locale, Locale> = { en: "zh", zh: "en", ja: "en", ko: "en" };
