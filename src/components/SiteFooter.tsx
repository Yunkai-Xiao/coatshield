import Link from "next/link";
import { MARKETING } from "@/content/marketing";
import { UI } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { localizedPath } from "@/lib/seo/locales";

/** Server-rendered site footer in the page's language. */
export function SiteFooter({ locale }: { locale: Locale }) {
  const m = MARKETING[locale];
  return (
    <footer className="site-footer no-print">
      <div
        className="container"
        style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <span>{m.footer.tagline}</span>
        <span>{m.footer.worksWith}</span>
      </div>
      <nav
        className="container"
        aria-label={m.footer.linksTitle}
        style={{ display: "flex", flexWrap: "wrap", gap: 16, marginTop: 10, fontSize: "0.85rem" }}
      >
        <Link href={localizedPath(locale, "/")}>{m.templateUi.breadcrumbHome}</Link>
        <Link href={localizedPath(locale, "/templates")}>{m.templateUi.breadcrumbTemplates}</Link>
        <Link href={localizedPath(locale, "/waiver-generator")}>{UI[locale].nav.waiverTool}</Link>
        <a href="/llms.txt">llms.txt</a>
      </nav>
    </footer>
  );
}
