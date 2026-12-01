import type { Metadata } from "next";
import { TemplatesIndexView } from "@/components/marketing/TemplatesIndexView";
import { MARKETING } from "@/content/marketing";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  locale: "en",
  path: "/templates",
  title: MARKETING.en.templatesIndex.title,
  description: MARKETING.en.templatesIndex.intro,
});

export default function Page() {
  return <TemplatesIndexView locale="en" />;
}
