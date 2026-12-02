"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "./LocaleProvider";
import { LanguageMenu } from "./LanguageMenu";
import { MobileNav, type NavItem } from "./MobileNav";
import {
  isMarketingPath,
  localizedPath,
  routeLocaleFromPathname,
  stripLocalePrefix,
} from "@/lib/seo/locales";
import { SIGN_IN_LINK_ENABLED, SITE_NAME } from "@/lib/seo/site";

const INTAKE_DEMO_PATH = "/intake/kumo-atelier";

/**
 * GroomShield's header for the marketing site, the demo desk and the account pages.
 * The pet-owner intake has its own salon-branded shell (src/app/(salon)/layout.tsx).
 */
export function Navbar() {
  const pathname = usePathname();
  const { locale, t } = useLocale();

  // Marketing pages have one URL per language; the app pages switch language in place.
  const unprefixed = stripLocalePrefix(pathname);
  const onMarketing = isMarketingPath(unprefixed) && routeLocaleFromPathname(pathname) !== null;

  // `match` is the unprefixed path a link is current for (prefix match except for "/").
  const links: NavItem[] = [
    { href: localizedPath(locale, "/"), match: "/", label: t.nav.overview },
    { href: "/demo", match: "/demo", label: t.nav.dashboard },
    { href: localizedPath(locale, "/templates"), match: "/templates", label: t.nav.templates },
    { href: localizedPath(locale, "/waiver-generator"), match: "/waiver-generator", label: t.nav.waiverTool },
  ].map(({ match, ...item }) => ({
    ...item,
    current: match === "/" ? unprefixed === "/" : unprefixed.startsWith(match),
  }));

  // Static link only when accounts are open: the navbar never calls /api/v1/me.
  const signIn = SIGN_IN_LINK_ENABLED ? { href: "/login", label: t.nav.signIn } : null;
  const cta = { href: INTAKE_DEMO_PATH, label: t.nav.tryIntake };

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href={localizedPath(locale, "/")} className="brand-mark" id="nav-brand">
          <span className="brand-emblem" aria-hidden="true">
            G
          </span>
          <span className="brand-name">{SITE_NAME}</span>
        </Link>

        <div className="header-desktop-only">
          <nav className="nav-links" aria-label={t.nav.menu}>
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="nav-link"
                aria-current={item.current ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="header-controls">
          <LanguageMenu mode={onMarketing ? "links" : "buttons"} unprefixed={unprefixed} />
          <div className="header-desktop-only">
            {signIn && (
              <Link href={signIn.href} className="btn btn-quiet btn-sm" id="nav-sign-in">
                {signIn.label}
              </Link>
            )}
            <Link href={cta.href} className="btn btn-primary btn-sm" id="nav-cta-intake">
              {cta.label}
            </Link>
          </div>
          <MobileNav links={links} signIn={signIn} cta={cta} />
        </div>
      </div>
    </header>
  );
}
