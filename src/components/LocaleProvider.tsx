"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { Locale } from "@/lib/types";
import { UI, UIStrings } from "@/lib/i18n";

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

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem("coatshield-locale");
    if (saved === "en" || saved === "zh" || saved === "ja" || saved === "ko") {
      setLocaleState(saved);
    }
  }, []);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem("coatshield-locale", next);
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
