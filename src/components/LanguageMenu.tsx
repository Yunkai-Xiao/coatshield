"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useLocale } from "./LocaleProvider";
import { LOCALE_FULL_NAMES, LOCALE_LABELS } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { HREFLANG, HTML_LANG, localizedPath } from "@/lib/seo/locales";

const LOCALES: Locale[] = ["en", "zh", "ja", "ko"];

/**
 * One compact language control. On marketing pages (`mode="links"`) every language is a real
 * `<a hreflang>` to its own URL, so crawlers see the alternates; on app pages (`mode="buttons"`)
 * the language switches in place. Built on <details>, so it opens before hydration too.
 * Item ids `lang-btn-<code>` are used by the browser tests.
 */
export function LanguageMenu({ mode, unprefixed = "/" }: { mode: "links" | "buttons"; unprefixed?: string }) {
  const { locale, setLocale, t } = useLocale();
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const details = ref.current;
    if (!details) return;
    const close = (focusSummary: boolean) => {
      if (!details.open) return;
      details.open = false;
      if (focusSummary) details.querySelector("summary")?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    const onPointer = (e: PointerEvent) => {
      if (!details.contains(e.target as Node)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  const choose = (code: Locale) => {
    setLocale(code);
    if (ref.current) ref.current.open = false;
  };

  return (
    <details className="lang-menu" ref={ref}>
      <summary id="lang-menu-btn" aria-label={`${t.nav.language}: ${LOCALE_FULL_NAMES[locale]}`}>
        <Globe size={16} aria-hidden="true" />
        <span>{LOCALE_LABELS[locale]}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </summary>
      <ul className="lang-menu-list" aria-label={t.nav.language}>
        {LOCALES.map((code) => {
          const current = code === locale;
          const content = (
            <>
              <span>{LOCALE_FULL_NAMES[code]}</span>
              {current && <Check size={15} aria-hidden="true" />}
            </>
          );
          return (
            <li key={code}>
              {mode === "links" ? (
                <Link
                  href={localizedPath(code, unprefixed)}
                  hrefLang={HREFLANG[code]}
                  lang={HTML_LANG[code]}
                  id={`lang-btn-${code}`}
                  className="lang-menu-item"
                  aria-current={current ? "true" : undefined}
                  onClick={() => choose(code)}
                >
                  {content}
                </Link>
              ) : (
                <button
                  type="button"
                  id={`lang-btn-${code}`}
                  lang={HTML_LANG[code]}
                  className="lang-menu-item"
                  aria-current={current ? "true" : undefined}
                  onClick={() => choose(code)}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
