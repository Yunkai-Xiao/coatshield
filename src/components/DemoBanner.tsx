"use client";

import Link from "next/link";
import { Info } from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { localizedPath } from "@/lib/seo/locales";

/**
 * Tells visitors the intake and desk are a public demo: no real personal data, temporary storage.
 * With `tour`, it also carries the demo-tour links (desk, product site), so the salon-branded intake
 * itself never links to GroomShield. The tour links go when the demo does (real salon intakes).
 */
export function DemoBanner({ tour = false }: { tour?: boolean }) {
  const { locale, t } = useLocale();
  return (
    <aside className="notice notice-warn no-print" role="note">
      <Info size={16} aria-hidden="true" />
      <div>
        <strong>{t.demo.bannerTitle}</strong> <span>{t.demo.bannerBody}</span>
        {tour && (
          <div className="notice-links">
            <Link href="/demo">{t.demo.tourDesk}</Link>
            <Link href={localizedPath(locale, "/")}>{t.demo.tourSite}</Link>
          </div>
        )}
      </div>
    </aside>
  );
}
