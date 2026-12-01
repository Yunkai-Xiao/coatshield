import type { Metadata } from "next";
import { WaiverGeneratorView } from "@/components/marketing/WaiverGeneratorView";
import { UI } from "@/lib/i18n";
import { buildMetadata } from "@/lib/seo/metadata";
import { GENERATOR_TITLE } from "@/lib/seo/pages";

export const metadata: Metadata = buildMetadata({
  locale: "en",
  path: "/waiver-generator",
  title: GENERATOR_TITLE.en,
  description: UI.en.waiver.subtitle,
});

export default function Page() {
  return <WaiverGeneratorView locale="en" />;
}
