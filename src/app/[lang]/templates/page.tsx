import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TemplatesIndexView } from "@/components/marketing/TemplatesIndexView";
import { MARKETING } from "@/content/marketing";
import { isPrefixedLocale } from "@/lib/seo/locales";
import { buildMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/templates">): Promise<Metadata> {
  const { lang } = await params;
  if (!isPrefixedLocale(lang)) return {};
  return buildMetadata({
    locale: lang,
    path: "/templates",
    title: MARKETING[lang].templatesIndex.title,
    description: MARKETING[lang].templatesIndex.intro,
  });
}

export default async function Page({ params }: PageProps<"/[lang]/templates">) {
  const { lang } = await params;
  if (!isPrefixedLocale(lang)) notFound();
  return <TemplatesIndexView locale={lang} />;
}
