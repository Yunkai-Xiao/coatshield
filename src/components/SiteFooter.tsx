"use client";

import Link from "next/link";
import { useLocale } from "./LocaleProvider";
import { LOCALE_FULL_NAMES } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { HREFLANG, HTML_LANG, localizedPath } from "@/lib/seo/locales";
import { SIGN_IN_LINK_ENABLED, SITE_NAME } from "@/lib/seo/site";

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];

/**
 * Site footer. A client component so that on app pages it follows an in-place language switch;
 * on marketing URLs the locale comes from the path, so the server HTML is already in that language.
 */
export function SiteFooter() {
  const { locale, setLocale, t } = useLocale();
  const f = t.footer;

  return (
    <footer className="site-footer no-print">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link href={localizedPath(locale, "/")} className="brand-mark">
              <span className="brand-emblem" aria-hidden="true">
                G
              </span>
              <span className="brand-name">{SITE_NAME}</span>
            </Link>
            <p>{f.tagline}</p>
            <p className="footer-note">{f.worksWith}</p>
          </div>

          <nav className="footer-col" aria-labelledby="footer-product">
            <h2 id="footer-product">{f.productTitle}</h2>
            <ul>
              <li>
                <Link href={localizedPath(locale, "/")}>{t.nav.overview}</Link>
              </li>
              <li>
                <Link href="/intake/kumo-atelier">{t.nav.intakeDemo}</Link>
              </li>
              <li>
                <Link href="/demo">{t.nav.dashboard}</Link>
              </li>
              {SIGN_IN_LINK_ENABLED && (
                <li>
                  <Link href="/login">{t.nav.signIn}</Link>
                </li>
              )}
            </ul>
          </nav>

          <nav className="footer-col" aria-labelledby="footer-tools">
            <h2 id="footer-tools">{f.toolsTitle}</h2>
            <ul>
              <li>
                <Link href={localizedPath(locale, "/waiver-generator")}>{t.nav.waiverTool}</Link>
              </li>
              <li>
                <Link href={localizedPath(locale, "/templates")}>{t.nav.templates}</Link>
              </li>
            </ul>
          </nav>

          <nav className="footer-col" aria-labelledby="footer-language">
            <h2 id="footer-language">{f.languageTitle}</h2>
            <ul>
              {LOCALES.map((code) => (
                <li key={code}>
                  {/* Remembers the choice like the header's language menu, so app pages follow it. */}
                  <a
                    href={localizedPath(code, "/")}
                    hrefLang={HREFLANG[code]}
                    lang={HTML_LANG[code]}
                    onClick={() => setLocale(code)}
                  >
                    {LOCALE_FULL_NAMES[code]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="footer-bottom">{f.copyright}</p>
      </div>
    </footer>
  );
}
