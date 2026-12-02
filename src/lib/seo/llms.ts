// /llms.txt: a short, factual Markdown summary for AI answer engines (llms.txt convention),
// built from the same content modules as the pages so it cannot drift.
import { MARKETING } from "@/content/marketing";
import { getTemplateCopy, TEMPLATE_SLUGS } from "@/content/templates";
import { LOCALE_FULL_NAMES } from "@/lib/i18n";
import { localizedPath, PREFIXED_LOCALES } from "./locales";
import { absoluteUrl, SITE_NAME } from "./site";
import { GENERATOR_TITLE } from "./pages";

export function buildLlmsTxt(): string {
  const en = MARKETING.en;
  const lines = [
    `# ${SITE_NAME}`,
    "",
    `> ${en.entityDescription}`,
    "",
    `${SITE_NAME} is for boutique and Asian Fusion pet grooming salons. It is available in English, Simplified Chinese, Japanese and Korean.`,
    en.worksAlongside.body,
    "Templates are general information, not legal advice.",
    "",
    "## Free tools",
    "",
    `- [${GENERATOR_TITLE.en}](${absoluteUrl("/waiver-generator")}): ${en.generatorFaq[0].a}`,
    "",
    "## Templates",
    "",
    ...TEMPLATE_SLUGS.map((slug) => {
      const copy = getTemplateCopy("en", slug);
      return `- [${copy.title}](${absoluteUrl(`/templates/${slug}`)}): ${copy.metaDescription}`;
    }),
    "",
    "## Product",
    "",
    `- [Home](${absoluteUrl("/")}): ${en.entityLong.join(" ")}`,
    `- [Owner intake demo](${absoluteUrl("/intake/kumo-atelier")}): demo with sample data`,
    "",
    "## Languages",
    "",
    ...PREFIXED_LOCALES.map(
      (l) => `- [${LOCALE_FULL_NAMES[l]}](${absoluteUrl(localizedPath(l, "/"))})`
    ),
    "",
    "## Optional",
    "",
    `- [Sitemap](${absoluteUrl("/sitemap.xml")})`,
    "",
  ];
  return lines.join("\n");
}
