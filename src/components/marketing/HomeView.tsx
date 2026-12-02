import Link from "next/link";
import { UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { localizedPath } from "@/lib/seo/locales";
import { MARKETING } from "@/content/marketing";
import { TEMPLATE_SLUGS } from "@/content/templates";
import { faqLd, JsonLd, organizationLd, softwareLd, websiteLd } from "@/lib/seo/jsonld";
import { Faq } from "./Faq";
import { PrepCardPreview } from "./PrepCardPreview";
import { TemplateLinkCards } from "./TemplateLinkCards";

/** Seed cards behind the sample cases, in the order of `home.scenarios`. */
const SCENARIO_CARDS = [
  { id: "cs-101", img: "/images/marketing/boba-640.webp", badgeClass: "badge-rust" },
  { id: "cs-102", img: "/images/marketing/mochi-640.webp", badgeClass: "badge-sage" },
  { id: "cs-103", img: "/images/marketing/yuzu-640.webp", badgeClass: "badge-amber" },
] as const;

/** Server-rendered home page body, shared by / and /zh, /ja, /ko. */
export function HomeView({ locale }: { locale: Locale }) {
  const t = UI[locale];
  const m = MARKETING[locale];

  return (
    <>
      <section className="hero-section">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="kicker">{t.home.kicker}</p>
            <h1 className="display-title">{t.home.headline}</h1>
            <p className="lead-copy measure">{t.home.subheadline}</p>
            <div className="hero-actions">
              <Link href="/intake/kumo-atelier" className="btn btn-primary" id="hero-cta-intake">
                {t.home.ctaPrimary}
              </Link>
              <Link href="/demo" className="btn btn-secondary" id="hero-cta-dashboard">
                {t.home.ctaSecondary}
              </Link>
            </div>
            <p className="hero-trust">{t.home.trustLine}</p>
          </div>
          <PrepCardPreview locale={locale} />
        </div>
      </section>

      <section className="section-band">
        <div className="container">
          <div className="section-head">
            <h2 className="section-title">{t.home.howTitle}</h2>
            <p className="lead-copy">{t.home.howSubtitle}</p>
          </div>
          <ol className="steps">
            {t.home.steps.map((step) => (
              <li key={step.num}>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section-band">
        <div className="container split-12">
          <h2 className="section-title">{m.whatIsTitle}</h2>
          <div className="prose-block">
            {m.entityLong.map((para) => (
              <p key={para}>{para}</p>
            ))}
            <h3>{m.worksAlongside.title}</h3>
            <p>{m.worksAlongside.body}</p>
          </div>
        </div>
      </section>

      <section className="section-band">
        <div className="container">
          <div className="section-head-row">
            <div className="stack-3">
              <h2 className="section-title">{t.home.scenariosTitle}</h2>
              <p className="lead-copy">{t.home.scenariosSubtitle}</p>
            </div>
            <Link href="/demo" className="btn btn-secondary btn-sm">
              {t.home.ctaSecondary}
            </Link>
          </div>
          <ul className="link-card-grid">
            {t.home.scenarios.map((s, i) => {
              const card = SCENARIO_CARDS[i];
              return (
                <li key={card.id}>
                  <Link href={`/demo?selected=${card.id}`} className="link-card link-card-media case-card">
                    <img
                      src={card.img}
                      alt={s.name}
                      width={640}
                      height={478}
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="link-card-body">
                      <span className={`badge ${card.badgeClass}`}>{s.badge}</span>
                      <div>
                        <h3 className="card-title">{s.name}</h3>
                        <p className="case-breed">{s.breed}</p>
                      </div>
                      <ul className="case-facts">
                        {s.facts.map((fact) => (
                          <li key={fact}>{fact}</li>
                        ))}
                      </ul>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="section-band">
        <div className="container">
          <div className="section-head-row">
            <h2 className="section-title">{m.templatesIndex.title}</h2>
            <p className="text-ui">
              <Link href={localizedPath(locale, "/templates")}>{m.templateUi.allTemplates}</Link>
            </p>
          </div>
          <TemplateLinkCards locale={locale} slugs={TEMPLATE_SLUGS} columns={3} />
        </div>
      </section>

      <section className="section-band">
        <div className="container">
          <Faq heading={m.templateUi.faqHeading} items={m.homeFaq} layout="split" />
        </div>
      </section>

      <section className="section-band section-closing">
        <div className="container">
          <div className="cta-band">
            <div className="cta-band-text">
              <h2 className="cta-band-title">{t.home.closingTitle}</h2>
              <p>{t.home.closingBody}</p>
            </div>
            <div className="cta-band-actions">
              <Link href="/intake/kumo-atelier" className="btn btn-primary" id="closing-cta-intake">
                {t.home.ctaPrimary}
              </Link>
              <Link href={localizedPath(locale, "/waiver-generator")} className="btn btn-secondary">
                {t.nav.waiverTool}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <JsonLd data={organizationLd()} />
      <JsonLd data={websiteLd(locale)} />
      <JsonLd data={softwareLd(locale)} />
      <JsonLd data={faqLd(m.homeFaq)} />
    </>
  );
}
