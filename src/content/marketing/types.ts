// Marketing copy for the indexable pages. Server-only: never import from a "use client" file.

export interface QA {
  q: string;
  a: string;
}

export interface MarketingContent {
  /** One sentence, the canonical description of GroomShield (home meta description, JSON-LD, llms.txt). */
  entityDescription: string;
  /** Heading of the "What is GroomShield?" block. */
  whatIsTitle: string;
  /** Two short paragraphs, 60–90 English words in total. */
  entityLong: [string, string];
  worksAlongside: { title: string; body: string };
  /** Exactly six questions, in the order given in the SEO plan. */
  homeFaq: QA[];
  generatorHowTo: { title: string; steps: { name: string; text: string }[] };
  generatorFaq: QA[];
  templatesIndex: { title: string; intro: string };
  templateUi: {
    templateHeading: string;
    copy: string;
    copied: string;
    customise: string;
    faqHeading: string;
    related: string;
    ctaGenerator: string;
    ctaIntake: string;
    updated: string;
    breadcrumbHome: string;
    breadcrumbTemplates: string;
    legalNote: string;
    allTemplates: string;
    /** Heading above the agreement in a given language on the bilingual page, e.g. "English version". */
    versionLabel: string;
    /** Shown when the clipboard write fails. */
    copyFailed: string;
    /** Accessible name of the breadcrumb navigation. */
    breadcrumbLabel: string;
  };
  footer: { tagline: string; worksWith: string; linksTitle: string };
  heroAlt: string;
  /** Small label above the waiver generator heading. */
  generatorEyebrow: string;
  /** Short description in the page language used in SoftwareApplication/WebApplication offers. */
  freeGeneratorOffer: string;
  /** featureList for SoftwareApplication JSON-LD: exactly four items. */
  featureList: [string, string, string, string];
}
