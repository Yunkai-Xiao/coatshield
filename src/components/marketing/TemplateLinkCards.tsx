import Link from "next/link";
import { getTemplateCopy, type TemplateSlug } from "@/content/templates";
import type { Locale } from "@/lib/types";
import { localizedPath } from "@/lib/seo/locales";

/** First sentence of an answer, for the cards (Latin or CJK punctuation). */
function firstSentence(text: string): string {
  const match = text.match(/^.+?[.!?。！？]/u);
  return match ? match[0] : text;
}

/**
 * Template links as whole-card links (`.link-card-grid`): title and the first sentence of the
 * template's answer. Used on home, the templates index, template pages and the waiver generator.
 */
export function TemplateLinkCards({
  locale,
  slugs,
  columns,
  titleTag = "h3",
}: {
  locale: Locale;
  slugs: readonly TemplateSlug[];
  columns: 2 | 3;
  /** Heading level of each card title, so the page outline has no gaps. */
  titleTag?: "h2" | "h3";
}) {
  const Title = titleTag;
  return (
    <ul className={columns === 2 ? "link-card-grid cols-2" : "link-card-grid"}>
      {slugs.map((slug) => {
        const copy = getTemplateCopy(locale, slug);
        return (
          <li key={slug}>
            <Link href={localizedPath(locale, `/templates/${slug}`)} className="link-card">
              <Title className="link-card-title">{copy.title}</Title>
              <p className="link-card-text">{firstSentence(copy.answer)}</p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
