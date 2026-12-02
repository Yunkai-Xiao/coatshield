"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "./LocaleProvider";
import { LOCALE_LABELS } from "@/lib/i18n";
import { Locale } from "@/lib/types";
import {
  HREFLANG,
  isMarketingPath,
  localizedPath,
  routeLocaleFromPathname,
  stripLocalePrefix,
} from "@/lib/seo/locales";
import { SITE_NAME } from "@/lib/seo/site";

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];

export function Navbar() {
  const pathname = usePathname();
  const { locale, setLocale, t } = useLocale();

  const isClientIntake = pathname.startsWith("/intake/");

  // Audience Separation: Pet parents visiting a salon's intake link see a clean,
  // white-labeled salon header—never GroomShield's B2B sales nav or Groomer Desk.
  if (isClientIntake) {
    return (
      <header className="site-header">
        <div className="container-narrow site-header-inner">
          <div className="brand-mark">
            <span className="brand-emblem">K</span>
            <div>
              <div className="brand-name" style={{ fontSize: "1.2rem", lineHeight: 1.1 }}>
                Kumo Pet Atelier
              </div>
              <div style={{ fontSize: "0.74rem", color: "var(--ink-muted)" }}>
                Cambie Village · Vancouver, BC
              </div>
            </div>
          </div>

          <div className="locale-switcher" role="group" aria-label="Language switcher">
            {LOCALES.map((code) => (
              <button
                key={code}
                type="button"
                id={`lang-btn-${code}`}
                onClick={() => setLocale(code)}
                className={`locale-btn${locale === code ? " active" : ""}`}
              >
                {LOCALE_LABELS[code]}
              </button>
            ))}
          </div>
        </div>
      </header>
    );
  }

  // Marketing pages have one URL per language; the app pages switch language in place.
  const unprefixed = stripLocalePrefix(pathname);
  const onMarketing = isMarketingPath(unprefixed) && routeLocaleFromPathname(pathname) !== null;

  // `match` is the unprefixed path a link is active for (prefix match except for "/").
  const links = [
    { href: localizedPath(locale, "/"), match: "/", label: t.nav.overview },
    { href: "/intake/kumo-atelier", match: "/intake", label: t.nav.intakeDemo },
    { href: "/demo", match: "/demo", label: t.nav.dashboard },
    { href: localizedPath(locale, "/templates"), match: "/templates", label: t.nav.templates },
    {
      href: localizedPath(locale, "/waiver-generator"),
      match: "/waiver-generator",
      label: t.nav.waiverTool,
    },
  ];

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href={localizedPath(locale, "/")} className="brand-mark" id="nav-brand">
          <span className="brand-emblem">G</span>
          <span className="brand-name">{SITE_NAME}</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          {links.map((item) => {
            const isActive =
              item.match === "/" ? unprefixed === "/" : unprefixed.startsWith(item.match);
            return (
              <Link
                key={item.match}
                href={item.href}
                className={`nav-link${isActive ? " active" : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="header-controls">
          <div className="locale-switcher" role="group" aria-label="Language switcher">
            {LOCALES.map((code) =>
              onMarketing ? (
                <Link
                  key={code}
                  href={localizedPath(code, unprefixed)}
                  hrefLang={HREFLANG[code]}
                  id={`lang-btn-${code}`}
                  onClick={() => setLocale(code)}
                  className={`locale-btn${locale === code ? " active" : ""}`}
                >
                  {LOCALE_LABELS[code]}
                </Link>
              ) : (
                <button
                  key={code}
                  type="button"
                  id={`lang-btn-${code}`}
                  onClick={() => setLocale(code)}
                  className={`locale-btn${locale === code ? " active" : ""}`}
                >
                  {LOCALE_LABELS[code]}
                </button>
              )
            )}
          </div>
          {/* Static link: the navbar never calls /api/v1/me; /login forwards a signed-in user. */}
          <Link href="/login" className="btn btn-ghost btn-sm" id="nav-sign-in">
            {t.nav.signIn}
          </Link>
          <Link
            href="/intake/kumo-atelier"
            className="btn btn-primary btn-sm"
            id="nav-cta-intake"
          >
            {t.nav.tryIntake}
          </Link>
        </div>
      </div>
    </header>
  );
}
