import Link from "next/link";
import { WaiverGenerator } from "@/components/WaiverGenerator";
import { MARKETING } from "@/content/marketing";
import { getTemplateCopy, TEMPLATE_SLUGS } from "@/content/templates";
import { UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { localizedPath } from "@/lib/seo/locales";
import { faqLd, howToLd, JsonLd, webAppLd } from "@/lib/seo/jsonld";
import { Faq } from "./Faq";

/** Server-rendered waiver generator page: heading in the HTML, interactive tool, then help. */
export function WaiverGeneratorView({ locale }: { locale: Locale }) {
  const t = UI[locale];
  const m = MARKETING[locale];
  return (
    <>
      <section className="dash-shell">
        <div className="container">
          <div className="no-print" style={{ maxWidth: 720 }}>
            <p className="eyebrow">{m.generatorEyebrow}</p>
            <h1 className="section-title" style={{ marginTop: 6 }}>
              {t.waiver.title}
            </h1>
            <p className="lead-copy" style={{ marginTop: 8, fontSize: "0.97rem" }}>
              {t.waiver.subtitle}
            </p>
          </div>

          <WaiverGenerator />
        </div>
      </section>

      <section className="section-band no-print">
        <div className="container" style={{ maxWidth: 820 }}>
          <h2 className="section-title">{m.generatorHowTo.title}</h2>
          <ol style={{ marginTop: 14, paddingLeft: 22, lineHeight: 1.7 }}>
            {m.generatorHowTo.steps.map((step) => (
              <li key={step.name} style={{ marginBottom: 8 }}>
                <strong>{step.name}</strong>
                <br />
                <span style={{ color: "var(--ink-secondary)" }}>{step.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="no-print">
        <Faq heading={m.templateUi.faqHeading} items={m.generatorFaq} />
      </div>

      <section className="section-band no-print">
        <div className="container" style={{ maxWidth: 820 }}>
          <h2 className="card-title">{m.templateUi.related}</h2>
          <ul style={{ marginTop: 10, paddingLeft: 20, lineHeight: 1.8 }}>
            {TEMPLATE_SLUGS.map((slug) => (
              <li key={slug}>
                <Link href={localizedPath(locale, `/templates/${slug}`)}>
                  {getTemplateCopy(locale, slug).title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <JsonLd data={webAppLd(locale)} />
      <JsonLd data={howToLd(locale)} />
      <JsonLd data={faqLd(m.generatorFaq)} />
    </>
  );
}
