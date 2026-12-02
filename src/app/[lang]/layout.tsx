import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { baseMetadata } from "@/lib/seo/metadata";
import "../globals.css";
import { fontClassName } from "@/lib/fonts";
import { LocaleProvider } from "@/components/LocaleProvider";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { VercelInsights } from "@/components/VercelInsights";
import { ANALYTICS_ENABLED } from "@/lib/seo/site";
import { HTML_LANG, isPrefixedLocale, PREFIXED_LOCALES } from "@/lib/seo/locales";

// Root layout for the locale-prefixed marketing pages: /zh, /ja, /ko and their subpages.
// Only these three values exist; any other first segment is a 404, and every page is prerendered.
export function generateStaticParams() {
  return PREFIXED_LOCALES.map((lang) => ({ lang }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  return isPrefixedLocale(lang) ? baseMetadata(lang) : {};
}

export default async function LangRootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isPrefixedLocale(lang)) notFound();

  return (
    <html lang={HTML_LANG[lang]} className={fontClassName}>
      <body>
        <LocaleProvider>
          <Navbar />
          <main>{children}</main>
          <SiteFooter locale={lang} />
        </LocaleProvider>
        {ANALYTICS_ENABLED && <VercelInsights />}
      </body>
    </html>
  );
}
