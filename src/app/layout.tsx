import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { LocaleProvider } from "@/components/LocaleProvider";
import { Navbar } from "@/components/Navbar";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CoatShield — Smart Pre-Groom Intake & Matting Shield for Pet Salons",
  description:
    "Photo-based coat & matting pre-screening, EN/中文/日本語/한국어 Asian Fusion style specs, vaccine OCR, and e-signed waivers that work alongside MoeGo, Gingr, and Square.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body>
        <LocaleProvider>
          <Navbar />
          <main>{children}</main>
          <footer className="site-footer no-print">
            <div
              className="container"
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <span>CoatShield · Pre-Groom Intake &amp; Matting Shield (EN · 中文 · 日本語 · 한국어)</span>
              <span>Built for Boutique &amp; Asian Fusion Salons · Works alongside MoeGo, Gingr &amp; Square</span>
            </div>
          </footer>
        </LocaleProvider>
      </body>
    </html>
  );
}
