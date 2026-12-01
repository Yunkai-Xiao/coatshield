import Link from "next/link";
import { MARKETING } from "@/content/marketing";
import {
  BILINGUAL_PAIR,
  getTemplateCopy,
  TEMPLATES,
  type TemplateSlug,
} from "@/content/templates";
import { LOCALE_FULL_NAMES } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { HTML_LANG, localizedPath } from "@/lib/seo/locales";
import { CONTENT_UPDATED } from "@/lib/seo/site";
import { clause, fullAgreement } from "@/lib/seo/template-text";
import { breadcrumbLd, faqLd, JsonLd, webPageLd } from "@/lib/seo/jsonld";
import { CopyButton } from "./CopyButton";
import { Faq } from "./Faq";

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
      heading: `${LOCALE_FULL_NAMES[l]} · ${label}`,
      text: fullAgreement(l),
    }));
  }
  const c = clause(locale, kind);
  return [{ locale, heading: c.heading, text: c.body }];
}

/** Server-rendered template landing page: answer first, then the template, then help. */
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
      <section className="section-band">
        <div className="container" style={{ maxWidth: 860 }}>
          <nav aria-label={ui.breadcrumbLabel} style={{ fontSize: "0.85rem", color: "var(--ink-muted)" }}>
            <Link href={crumbs[0].path}>{crumbs[0].name}</Link>
            {" › "}
            <Link href={crumbs[1].path}>{crumbs[1].name}</Link>
            {" › "}
            <span aria-current="page">{copy.title}</span>
          </nav>

          <h1 className="section-title" style={{ marginTop: 12 }}>
            {copy.title}
          </h1>
          <p className="lead-copy" style={{ marginTop: 12 }}>
            {copy.answer}
          </p>
          <p style={{ marginTop: 10, fontSize: "0.85rem", color: "var(--ink-muted)" }}>
            {ui.updated}: <time dateTime={CONTENT_UPDATED}>{CONTENT_UPDATED}</time> · {ui.legalNote}
          </p>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginTop: 28,
            }}
          >
            <h2 className="card-title">{ui.templateHeading}</h2>
            <CopyButton
              text={copyText}
              label={ui.copy}
              copiedLabel={ui.copied}
              failedLabel={ui.copyFailed}
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 12 }}>
            {blocks.map((b, i) => (
              <div
                key={`${b.locale}-${i}`}
                className="policy-paper"
                id={i === 0 ? "template-text" : undefined}
                lang={HTML_LANG[b.locale]}
              >
                {b.heading && (
                  <h3 className="card-title" style={{ whiteSpace: "normal", marginBottom: 8 }}>
                    {b.heading}
                  </h3>
                )}
                {b.text}
              </div>
            ))}
          </div>

          <h2 className="card-title" style={{ marginTop: 32 }}>
            {ui.customise}
          </h2>
          <ul
            style={{ marginTop: 10, paddingLeft: 20, lineHeight: 1.7, color: "var(--ink-secondary)" }}
          >
            {copy.customise.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <Faq heading={ui.faqHeading} items={copy.faq} />

      <section className="section-band">
        <div className="container" style={{ maxWidth: 860 }}>
          <div
            className="surface-muted"
            style={{ padding: "24px 28px", display: "flex", flexWrap: "wrap", gap: 12 }}
          >
            <Link href={localizedPath(locale, "/waiver-generator")} className="btn btn-primary btn-sm">
              {ui.ctaGenerator}
            </Link>
            <Link href="/intake/kumo-atelier?step=4" className="btn btn-secondary btn-sm">
              {ui.ctaIntake}
            </Link>
          </div>

          <h2 className="card-title" style={{ marginTop: 28 }}>
            {ui.related}
          </h2>
          <ul style={{ marginTop: 10, paddingLeft: 20, lineHeight: 1.8 }}>
            {TEMPLATES[slug].related.map((r) => (
              <li key={r}>
                <Link href={localizedPath(locale, `/templates/${r}`)}>
                  {getTemplateCopy(locale, r).title}
                </Link>
              </li>
            ))}
            <li>
              <Link href={localizedPath(locale, "/templates")}>{ui.allTemplates}</Link>
            </li>
          </ul>
        </div>
      </section>

      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd
        data={webPageLd({ locale, path, name: copy.title, description: copy.metaDescription })}
      />
      <JsonLd data={faqLd(copy.faq)} />
    </>
  );
}
