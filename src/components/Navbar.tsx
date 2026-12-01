"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "./LocaleProvider";
import { LOCALE_LABELS } from "@/lib/i18n";
import { Locale } from "@/lib/types";

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];

export function Navbar() {
  const pathname = usePathname();
  const { locale, setLocale, t } = useLocale();

  const isClientIntake = pathname.startsWith("/intake/");

  // Audience Separation: Pet parents visiting a salon's intake link see a clean,
  // white-labeled salon header—never CoatShield's B2B sales nav or Groomer Desk.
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

  const links = [
    { href: "/", label: t.nav.overview },
    { href: "/intake/kumo-atelier", label: t.nav.intakeDemo },
    { href: "/dashboard", label: t.nav.dashboard },
    { href: "/waiver-generator", label: t.nav.waiverTool },
  ];

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href="/" className="brand-mark" id="nav-brand">
          <span className="brand-emblem">C</span>
          <span className="brand-name">CoatShield</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          {links.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href.split("/").slice(0, 2).join("/"));
            return (
              <Link
                key={item.href}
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
