import type { MetadataRoute } from "next";
import { TEMPLATE_SLUGS } from "@/content/templates";
import { languageAlternates, localizedPath, MARKETING_LOCALES } from "@/lib/seo/locales";
import { absoluteUrl, CONTENT_UPDATED } from "@/lib/seo/site";

// Indexable marketing pages only: never /dashboard, /demo, /login, /auth/*, /intake/*, /api/* or /llms.txt.
const MARKETING_PATHS = [
  "/",
  "/waiver-generator",
  "/templates",
  ...TEMPLATE_SLUGS.map((slug) => `/templates/${slug}`),
];

function priority(path: string): number {
  if (path === "/") return 1;
  if (path === "/waiver-generator") return 0.9;
  return 0.8;
}

export default function sitemap(): MetadataRoute.Sitemap {
  return MARKETING_PATHS.flatMap((path) => {
    const languages = Object.fromEntries(
      Object.entries(languageAlternates(path)).map(([lang, url]) => [lang, absoluteUrl(url)])
    );
    return MARKETING_LOCALES.map((locale) => ({
      url: absoluteUrl(localizedPath(locale, path)),
      lastModified: CONTENT_UPDATED,
      changeFrequency: "monthly" as const,
      priority: priority(path),
      alternates: { languages },
    }));
  });
}
