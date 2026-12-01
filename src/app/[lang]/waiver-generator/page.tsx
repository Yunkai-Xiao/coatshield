import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WaiverGeneratorView } from "@/components/marketing/WaiverGeneratorView";
import { UI } from "@/lib/i18n";
import { isPrefixedLocale } from "@/lib/seo/locales";
import { buildMetadata } from "@/lib/seo/metadata";
import { GENERATOR_TITLE } from "@/lib/seo/pages";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/waiver-generator">): Promise<Metadata> {
  const { lang } = await params;
  if (!isPrefixedLocale(lang)) return {};
  return buildMetadata({
    locale: lang,
    path: "/waiver-generator",
    title: GENERATOR_TITLE[lang],
    description: UI[lang].waiver.subtitle,
  });
}

export default async function Page({ params }: PageProps<"/[lang]/waiver-generator">) {
  const { lang } = await params;
  if (!isPrefixedLocale(lang)) notFound();
  return <WaiverGeneratorView locale={lang} />;
}
