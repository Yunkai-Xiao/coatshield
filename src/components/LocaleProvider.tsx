"use client";

import React, { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Locale } from "@/lib/types";
import { UI, UIStrings } from "@/lib/i18n";
import { HTML_LANG, routeLocaleFromPathname } from "@/lib/seo/locales";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: UIStrings;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "en",
  setLocale: () => {},
  t: UI.en,
});

// A language the visitor explicitly picked in a switcher.
const STORAGE_KEY = "coatshield-locale";
// The language of the last marketing page they read (/, /zh, /ja, /ko ...). Used only when
// they never picked one, so /ja → "Try intake" opens the intake demo in Japanese.
const LAST_MARKETING_KEY = "coatshield-marketing-locale";
const listeners = new Set<() => void>();
// Fallback for blocked storage, so a choice still applies for this page view.
const memory = new Map<string, string>();

function isLocale(value: string | null): value is Locale {
  return value === "en" || value === "zh" || value === "ja" || value === "ko";
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null; // Storage blocked (private mode, sandboxed frame).
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memory.set(key, value); // Storage blocked: keep the choice for this page view.
  }
}

function subscribeLocale(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === LAST_MARKETING_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function getLocaleSnapshot(): Locale {
  if (typeof window === "undefined") return "en";
  const explicit = readStorage(STORAGE_KEY);
  if (isLocale(explicit)) return explicit;
  const lastMarketing = readStorage(LAST_MARKETING_KEY);
  return isLocale(lastMarketing) ? lastMarketing : "en";
}

function getServerLocaleSnapshot(): Locale {
  return "en";
}

/**
 * On marketing pages the URL decides the language (/zh, /ja, /ko, or unprefixed English),
 * so server HTML, navbar and widgets agree. On /intake, /demo, /dashboard and /login the visitor's explicit
 * choice applies, else the language of the last marketing page they read, else English.
 */
export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const routeLocale = routeLocaleFromPathname(pathname ?? "/");
  const storedLocale = useSyncExternalStore(
    subscribeLocale,
    getLocaleSnapshot,
    getServerLocaleSnapshot
  );
  const locale = routeLocale ?? storedLocale;

  // Remember the marketing page's language (never overrides an explicit choice; sets no state).
  useEffect(() => {
    if (routeLocale) writeStorage(LAST_MARKETING_KEY, routeLocale);
  }, [routeLocale]);

  // <html lang> follows an in-place switch on app pages, so :lang() rules and screen readers agree.
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale];
  }, [locale]);

  const setLocale = (next: Locale) => {
    if (typeof window !== "undefined") writeStorage(STORAGE_KEY, next);
    listeners.forEach((cb) => cb());
  };

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t: UI[locale] }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
