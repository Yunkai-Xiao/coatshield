import { WaiverGenerator } from "@/components/WaiverGenerator";
import { MARKETING } from "@/content/marketing";
import { TEMPLATE_SLUGS } from "@/content/templates";
import { UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { faqLd, howToLd, JsonLd, webAppLd } from "@/lib/seo/jsonld";
import { Faq } from "./Faq";
import { TemplateLinkCards } from "./TemplateLinkCards";

/**
 * Server-rendered waiver generator page: heading in the HTML, interactive tool, then help. Every
 * section uses `.container`, so they share the page's left edge. Section headings use the page-title
 * size so they never outrank the h1.
 */
export function WaiverGeneratorView({ locale }: { locale: Locale }) {
  const t = UI[locale];
  const m = MARKETING[locale];
  return (
    <>
      <div className="page-shell">
        <div className="container stack-8">
          <header className="stack-3 no-print">
            <h1 className="page-title">{t.waiver.title}</h1>
            <p className="lead-copy measure">{t.waiver.subtitle}</p>
          </header>

          <WaiverGenerator />
        </div>
      </div>

      <section className="section-band no-print">
        <div className="container">
          <div className="section-head">
            <h2 className="page-title">{m.generatorHowTo.title}</h2>
          </div>
          <ol className="steps cols-2">
            {m.generatorHowTo.steps.map((step) => (
              <li key={step.name}>
                <h3>{step.name}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section-band no-print">
        <div className="container">
          <Faq
            heading={m.templateUi.faqHeading}
            items={m.generatorFaq}
            layout="split"
            headingClassName="page-title"
          />
        </div>
      </section>

      <section className="section-band no-print">
        <div className="container">
          <div className="section-head">
            <h2 className="page-title">{m.templateUi.related}</h2>
          </div>
          <TemplateLinkCards locale={locale} slugs={TEMPLATE_SLUGS} columns={3} />
        </div>
      </section>

      <JsonLd data={webAppLd(locale)} />
      <JsonLd data={howToLd(locale)} />
      <JsonLd data={faqLd(m.generatorFaq)} />
    </>
  );
}
