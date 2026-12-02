import Link from "next/link";
import { MARKETING } from "@/content/marketing";
import { getTemplateCopy, TEMPLATE_SLUGS } from "@/content/templates";
import { UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { localizedPath } from "@/lib/seo/locales";
import { breadcrumbLd, itemListLd, JsonLd } from "@/lib/seo/jsonld";
import { TemplateLinkCards } from "./TemplateLinkCards";

export function TemplatesIndexView({ locale }: { locale: Locale }) {
  const m = MARKETING[locale];
  const items = TEMPLATE_SLUGS.map((slug) => ({
    slug,
    copy: getTemplateCopy(locale, slug),
    path: localizedPath(locale, `/templates/${slug}`),
  }));

  return (
    <>
      <div className="page-shell">
        <div className="container page-flow">
          <header className="stack-3">
            <h1 className="page-title">{m.templatesIndex.title}</h1>
            <p className="lead-copy measure">{m.templatesIndex.intro}</p>
          </header>

          <TemplateLinkCards locale={locale} slugs={TEMPLATE_SLUGS} columns={3} titleTag="h2" />

          <div className="cta-band">
            <div className="cta-band-text">
              <h2 className="cta-band-title">{m.templateUi.ctaGenerator}</h2>
            </div>
            <div className="cta-band-actions">
              <Link href={localizedPath(locale, "/waiver-generator")} className="btn btn-primary">
                {UI[locale].nav.waiverTool}
              </Link>
            </div>
          </div>
        </div>
      </div>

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
