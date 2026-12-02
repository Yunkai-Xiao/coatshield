import Link from "next/link";
import { Info } from "lucide-react";
import { MARKETING } from "@/content/marketing";
import {
  BILINGUAL_PAIR,
  getTemplateCopy,
  TEMPLATES,
  type TemplateSlug,
} from "@/content/templates";
import { fmt, LOCALE_FULL_NAMES, UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { HTML_LANG, localizedPath } from "@/lib/seo/locales";
import { CONTENT_UPDATED } from "@/lib/seo/site";
import { clause, fullAgreement } from "@/lib/seo/template-text";
import { breadcrumbLd, faqLd, JsonLd, webPageLd } from "@/lib/seo/jsonld";
import { CopyButton } from "./CopyButton";
import { Faq } from "./Faq";
import { TemplateLinkCards } from "./TemplateLinkCards";

interface Block {
  locale: Locale;
  heading?: string;
  text: string;
}

/** The template text blocks for a slug, all generated at build time from waiver-template.ts. */
function templateBlocks(locale: Locale, slug: TemplateSlug): Block[] {
  const { kind } = TEMPLATES[slug];
  if (kind === "full") return [{ locale, text: fullAgreement(locale) }];
  if (kind === "bilingual") {
    const label = MARKETING[locale].templateUi.versionLabel;
    return [locale, BILINGUAL_PAIR[locale]].map((l) => ({
      locale: l,
      heading: fmt(label, { language: LOCALE_FULL_NAMES[l] }),
      text: fullAgreement(l),
    }));
  }
  const c = clause(locale, kind);
  return [{ locale, heading: c.heading, text: c.body }];
}

/**
 * Server-rendered template landing page: answer first, then the template, then help. Everything
 * sits in one `.container-narrow` column so all blocks share a left edge.
 */
export function TemplateView({ locale, slug }: { locale: Locale; slug: TemplateSlug }) {
  const m = MARKETING[locale];
  const ui = m.templateUi;
  const copy = getTemplateCopy(locale, slug);
  const path = `/templates/${slug}`;
  const blocks = templateBlocks(locale, slug);
  const copyText = blocks.map((b) => (b.heading ? `${b.heading}\n${b.text}` : b.text)).join("\n\n");
  const crumbs = [
    { name: ui.breadcrumbHome, path: localizedPath(locale, "/") },
    { name: ui.breadcrumbTemplates, path: localizedPath(locale, "/templates") },
    { name: copy.title, path: localizedPath(locale, path) },
  ];

  return (
    <>
      <article className="page-shell">
        <div className="container-narrow page-flow">
          <div className="stack-6">
            <nav className="breadcrumb" aria-label={ui.breadcrumbLabel}>
              <ol>
                <li>
                  <Link href={crumbs[0].path}>{crumbs[0].name}</Link>
                </li>
                <li>
                  <Link href={crumbs[1].path}>{crumbs[1].name}</Link>
                </li>
                <li aria-current="page">{copy.title}</li>
              </ol>
            </nav>

            <header className="stack-3">
              <h1 className="page-title">{copy.title}</h1>
              <p className="lead-copy">{copy.answer}</p>
              <p className="text-sm text-muted">
                {ui.updated}: <time dateTime={CONTENT_UPDATED}>{CONTENT_UPDATED}</time>
              </p>
            </header>

            <p className="notice notice-info">
              <Info size={16} aria-hidden="true" />
              <span>{ui.legalNote}</span>
            </p>
          </div>

          <section className="stack-4">
            <div className="split">
              <h2 className="card-title">{ui.templateHeading}</h2>
              <CopyButton
                text={copyText}
                label={ui.copy}
                copiedLabel={ui.copied}
                failedLabel={ui.copyFailed}
              />
            </div>
            <div className="stack-4">
              {blocks.map((b, i) => (
                <div
                  key={`${b.locale}-${i}`}
                  className="policy-paper"
                  id={i === 0 ? "template-text" : undefined}
                  lang={HTML_LANG[b.locale]}
                >
                  {b.heading && <h3>{b.heading}</h3>}
                  {b.text}
                </div>
              ))}
            </div>
          </section>

          <section className="stack-3">
            <h2 className="card-title">{ui.customise}</h2>
            <ul className="list-bullets text-secondary">
              {copy.customise.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section>
            <Faq heading={ui.faqHeading} items={copy.faq} layout="stack" headingClassName="card-title" />
          </section>

          <div className="cta-band">
            <div className="cta-band-text">
              <h2 className="cta-band-title">{ui.ctaGenerator}</h2>
            </div>
            <div className="cta-band-actions">
              <Link href={localizedPath(locale, "/waiver-generator")} className="btn btn-primary">
                {UI[locale].nav.waiverTool}
              </Link>
              <Link href="/intake/kumo-atelier?step=4" className="btn btn-secondary">
                {ui.signingStep}
              </Link>
            </div>
          </div>

          <section className="stack-4">
            <h2 className="card-title">{ui.related}</h2>
            <TemplateLinkCards locale={locale} slugs={TEMPLATES[slug].related} columns={2} />
            <p className="text-ui">
              <Link href={localizedPath(locale, "/templates")}>{ui.allTemplates}</Link>
            </p>
          </section>
        </div>
      </article>

      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd
        data={webPageLd({ locale, path, name: copy.title, description: copy.metaDescription })}
      />
      <JsonLd data={faqLd(copy.faq)} />
    </>
  );
}
