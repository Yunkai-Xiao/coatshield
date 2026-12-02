import type { Metadata } from "next";
import "./globals.css";
import { fontClassName } from "@/lib/fonts";
import { NotFoundBody } from "@/components/NotFoundBody";

// Served for any URL that matches no route (the app has three root layouts, so no single
// not-found.tsx can cover them). It bypasses every layout: it brings its own styles and fonts.
// Next adds noindex itself.
export const metadata: Metadata = { title: "Page not found | GroomShield" };

export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontClassName}>
      <body>
        <main>
          <NotFoundBody />
        </main>
      </body>
    </html>
  );
}
