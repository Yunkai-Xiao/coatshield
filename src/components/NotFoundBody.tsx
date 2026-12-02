import Link from "next/link";
import { LOCALE_FULL_NAMES } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { HREFLANG, HTML_LANG, localizedPath } from "@/lib/seo/locales";
import { SITE_NAME } from "@/lib/seo/site";

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];

/**
 * The branded 404 body. `standalone` (global-not-found, which has no layout) adds the brand mark and
 * the language links; inside the default layout the header and footer already carry both.
 */
export function NotFoundBody({ standalone = true }: { standalone?: boolean }) {
  return (
    <div className={`container-auth not-found${standalone ? " not-found-standalone" : ""}`}>
      {standalone && (
        <Link href="/" className="brand-mark">
          <span className="brand-emblem" aria-hidden="true">
            G
          </span>
          <span className="brand-name">{SITE_NAME}</span>
        </Link>
      )}
      <div className="stack-3">
        <h1 className="page-title">Page not found</h1>
        <p className="text-secondary">The page you are looking for does not exist or has moved.</p>
      </div>
      <div className="cluster">
        <Link href="/" className="btn btn-primary">
          Back to the overview
        </Link>
        <Link href="/templates" className="btn btn-secondary">
          Templates
        </Link>
      </div>
      {standalone && (
        <nav className="not-found-langs" aria-label="Language">
          {LOCALES.map((code) => (
            <a key={code} href={localizedPath(code, "/")} hrefLang={HREFLANG[code]} lang={HTML_LANG[code]}>
              {LOCALE_FULL_NAMES[code]}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
