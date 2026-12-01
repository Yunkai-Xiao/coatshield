import type { Locale } from "@/lib/types";
import { MARKETING } from "@/content/marketing";

/** Meta description of each language's home page: the canonical one-sentence description. */
export function homeDescription(locale: Locale): string {
  return MARKETING[locale].entityDescription;
}
