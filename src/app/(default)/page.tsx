import type { Metadata } from "next";
import { HomeView } from "@/components/marketing/HomeView";
import { buildMetadata, HOME_TITLE } from "@/lib/seo/metadata";
import { homeDescription } from "@/lib/seo/home";

export const metadata: Metadata = buildMetadata({
  locale: "en",
  path: "/",
  title: HOME_TITLE.en,
  description: homeDescription("en"),
  absoluteTitle: true,
});

export default function Page() {
  return <HomeView locale="en" />;
}
