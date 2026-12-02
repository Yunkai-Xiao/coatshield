import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo/metadata";

// Public sandbox desk (sample cards, one sandbox per browser): never indexed (also sent as an
// X-Robots-Tag header, see next.config.ts).
export const metadata: Metadata = { ...NOINDEX, title: "Groomer Desk (demo)" };

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
