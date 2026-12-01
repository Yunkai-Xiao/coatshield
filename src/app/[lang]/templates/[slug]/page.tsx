import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TemplateView } from "@/components/marketing/TemplateView";
import { getTemplateCopy, isTemplateSlug, TEMPLATE_SLUGS } from "@/content/templates";
import { isPrefixedLocale } from "@/lib/seo/locales";
import { buildMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return TEMPLATE_SLUGS.map((slug) => ({ slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/templates/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isPrefixedLocale(lang) || !isTemplateSlug(slug)) return {};
  const copy = getTemplateCopy(lang, slug);
  return buildMetadata({
    locale: lang,
    path: `/templates/${slug}`,
    title: copy.title,
    description: copy.metaDescription,
  });
}

export default async function Page({ params }: PageProps<"/[lang]/templates/[slug]">) {
  const { lang, slug } = await params;
  if (!isPrefixedLocale(lang) || !isTemplateSlug(slug)) notFound();
  return <TemplateView locale={lang} slug={slug} />;
}
