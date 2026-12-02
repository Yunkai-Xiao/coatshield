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
    /** Sentence that heads the generator call-to-action band. */
    ctaGenerator: string;
    /** Secondary button to the intake's signing step (/intake/kumo-atelier?step=4). */
    signingStep: string;
    updated: string;
    breadcrumbHome: string;
    breadcrumbTemplates: string;
    legalNote: string;
    allTemplates: string;
    /** Heading above the agreement in a given language on the bilingual page; `{language}` is the
     * language's own name, e.g. "{language} version" gives "English version". */
    versionLabel: string;
    /** Shown when the clipboard write fails. */
    copyFailed: string;
    /** Accessible name of the breadcrumb navigation. */
    breadcrumbLabel: string;
  };
  heroAlt: string;
  /** Short description in the page language used in SoftwareApplication/WebApplication offers. */
  freeGeneratorOffer: string;
  /** featureList for SoftwareApplication JSON-LD: exactly four items. */
  featureList: [string, string, string, string];
}
