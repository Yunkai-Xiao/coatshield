"use client";

import { useLocale } from "@/components/LocaleProvider";

/** Tells visitors the intake and desk are a public demo: no real personal data, temporary storage. */
export function DemoBanner() {
  const { t } = useLocale();
  return (
    <aside className="demo-banner no-print" role="note">
      <strong>{t.demo.bannerTitle}</strong> <span>{t.demo.bannerBody}</span>
    </aside>
  );
}
