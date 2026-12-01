// Marketing copy for the indexable pages. Server-only: must never be imported by a
// "use client" file (keeps every language's copy out of the client bundle).
import type { Locale } from "@/lib/types";
import type { MarketingContent } from "./types";
import { en } from "./en";
import { zh } from "./zh";
import { ja } from "./ja";
import { ko } from "./ko";

export type { MarketingContent, QA } from "./types";

export const MARKETING: Record<Locale, MarketingContent> = { en, zh, ja, ko };

/** zh / ja / ko were drafted by the implementer; flip to "reviewed" after a native-speaker read. */
export const REVIEW_STATUS: Record<Locale, "reviewed" | "needs-native-review"> = {
  en: "reviewed",
  zh: "needs-native-review",
  ja: "needs-native-review",
  ko: "needs-native-review",
};
