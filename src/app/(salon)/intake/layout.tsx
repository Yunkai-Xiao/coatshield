import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo/metadata";

// Salon intake links are for a salon's own clients: never indexed
// (also sent as an X-Robots-Tag header, see next.config.ts).
export const metadata: Metadata = { ...NOINDEX, title: "Pre-Groom Check-In" };

export default function IntakeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
