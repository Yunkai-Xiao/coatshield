import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo/metadata";

// Private groomer desk: never indexed (also sent as an X-Robots-Tag header, see next.config.ts).
export const metadata: Metadata = { ...NOINDEX, title: "Groomer Desk" };

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
