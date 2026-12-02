import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo/metadata";

// The emailed sign-in link lands here: never indexed (also sent as an X-Robots-Tag header).
export const metadata: Metadata = { ...NOINDEX, title: "Finish signing in" };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
