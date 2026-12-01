import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HomeView } from "@/components/marketing/HomeView";
import { isPrefixedLocale } from "@/lib/seo/locales";
import { buildMetadata, HOME_TITLE } from "@/lib/seo/metadata";
import { homeDescription } from "@/lib/seo/home";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isPrefixedLocale(lang)) return {};
  return buildMetadata({
    locale: lang,
    path: "/",
    title: HOME_TITLE[lang],
    description: homeDescription(lang),
    absoluteTitle: true,
  });
}

export default async function Page({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isPrefixedLocale(lang)) notFound();
  return <HomeView locale={lang} />;
}
