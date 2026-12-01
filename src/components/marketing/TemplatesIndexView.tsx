import Link from "next/link";
import { MARKETING } from "@/content/marketing";
import { getTemplateCopy, TEMPLATE_SLUGS } from "@/content/templates";
import type { Locale } from "@/lib/types";
import { localizedPath } from "@/lib/seo/locales";
import { breadcrumbLd, itemListLd, JsonLd } from "@/lib/seo/jsonld";

/** First sentence of an answer, for the index cards (Latin or CJK punctuation). */
function firstSentence(text: string): string {
  const match = text.match(/^.+?[.!?。！？]/u);
  return match ? match[0] : text;
}

export function TemplatesIndexView({ locale }: { locale: Locale }) {
  const m = MARKETING[locale];
  const items = TEMPLATE_SLUGS.map((slug) => ({
    slug,
    copy: getTemplateCopy(locale, slug),
    path: localizedPath(locale, `/templates/${slug}`),
  }));

  return (
    <>
      <section className="section-band">
        <div className="container">
          <div style={{ maxWidth: 720 }}>
            <h1 className="section-title">{m.templatesIndex.title}</h1>
            <p className="lead-copy" style={{ marginTop: 10 }}>
              {m.templatesIndex.intro}
            </p>
          </div>
          <div className="steps-grid" style={{ marginTop: 24 }}>
            {items.map((item) => (
              <article key={item.slug} className="surface-card step-card">
                <h2 className="card-title">
                  <Link href={item.path}>{item.copy.title}</Link>
                </h2>
                <p style={{ color: "var(--ink-secondary)", fontSize: "0.93rem" }}>
                  {firstSentence(item.copy.answer)}
                </p>
              </article>
            ))}
          </div>
          <p style={{ marginTop: 24 }}>
            <Link href={localizedPath(locale, "/waiver-generator")} className="btn btn-primary btn-sm">
              {m.templateUi.ctaGenerator}
            </Link>
          </p>
        </div>
      </section>

      <JsonLd
        data={breadcrumbLd([
          { name: m.templateUi.breadcrumbHome, path: localizedPath(locale, "/") },
          { name: m.templateUi.breadcrumbTemplates, path: localizedPath(locale, "/templates") },
        ])}
      />
      <JsonLd data={itemListLd(items.map((i) => ({ name: i.copy.title, path: i.path })))} />
    </>
  );
}
