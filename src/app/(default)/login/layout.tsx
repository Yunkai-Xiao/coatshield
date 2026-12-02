import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo/metadata";

// Sign-in: never indexed (also sent as an X-Robots-Tag header, see next.config.ts).
export const metadata: Metadata = { ...NOINDEX, title: "Sign in" };

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
