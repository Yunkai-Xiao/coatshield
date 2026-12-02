import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo/metadata";
import "../globals.css";
import { fontClassName } from "@/lib/fonts";
import { LocaleProvider } from "@/components/LocaleProvider";
import { SalonHeader } from "@/components/SalonHeader";
import { VercelInsights } from "@/components/VercelInsights";
import { ANALYTICS_ENABLED, SITE_URL } from "@/lib/seo/site";

export const metadata: Metadata = { metadataBase: new URL(SITE_URL), ...NOINDEX };

// Root layout for the pet-owner intake (/intake/[slug]): the salon's page, so no GroomShield
// navigation or footer is in the tree at all (docs/design/lessons.md, L5). Same URL as before.
export default function SalonRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fontClassName}>
      <body>
        <LocaleProvider>
          <SalonHeader />
          <main>{children}</main>
        </LocaleProvider>
        {ANALYTICS_ENABLED && <VercelInsights />}
      </body>
    </html>
  );
}
