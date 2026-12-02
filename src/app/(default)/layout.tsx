import type { Metadata } from "next";
import { baseMetadata } from "@/lib/seo/metadata";
import "../globals.css";
import { fontClassName } from "@/lib/fonts";
import { LocaleProvider } from "@/components/LocaleProvider";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { VercelInsights } from "@/components/VercelInsights";
import { ANALYTICS_ENABLED } from "@/lib/seo/site";

export const metadata: Metadata = baseMetadata("en");

// Root layout for English marketing pages and for the app pages (/demo, /dashboard, /login, /auth).
// The pet-owner intake has its own root layout, src/app/(salon)/layout.tsx.
// Locale-prefixed marketing pages (/zh, /ja, /ko) use src/app/[lang]/layout.tsx.
export default function DefaultRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fontClassName}>
      <body>
        <LocaleProvider>
          <Navbar />
          <main>{children}</main>
          <SiteFooter />
        </LocaleProvider>
        {ANALYTICS_ENABLED && <VercelInsights />}
      </body>
    </html>
  );
}
