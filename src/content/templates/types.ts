import type { QA } from "../marketing/types";

export const TEMPLATE_SLUGS = [
  "dog-grooming-matting-waiver",
  "dog-grooming-cancellation-policy",
  "senior-dog-grooming-release-form",
  "double-coat-shave-waiver",
  "dog-grooming-waiver-template",
  "bilingual-pet-grooming-waiver",
] as const;

export type TemplateSlug = (typeof TEMPLATE_SLUGS)[number];

export interface TemplateCopy {
  /** <h1>, <title> and Open Graph title. */
  title: string;
  /** 120–155 English characters (CJK 60–80). */
  metaDescription: string;
  /** 40–70 English words directly under the <h1>; first sentence defines the document. */
  answer: string;
  /** 3–4 bullets naming what a salon must change. */
  customise: string[];
  /** 3–4 items, answers 40–80 English words, first sentence a direct answer. */
  faq: QA[];
}

export type TemplateCopySet = Record<TemplateSlug, TemplateCopy>;
