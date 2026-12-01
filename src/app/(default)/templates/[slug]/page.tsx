import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TemplateView } from "@/components/marketing/TemplateView";
import { getTemplateCopy, isTemplateSlug, TEMPLATE_SLUGS } from "@/content/templates";
import { buildMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return TEMPLATE_SLUGS.map((slug) => ({ slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: PageProps<"/templates/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!isTemplateSlug(slug)) return {};
  const copy = getTemplateCopy("en", slug);
  return buildMetadata({
    locale: "en",
    path: `/templates/${slug}`,
    title: copy.title,
    description: copy.metaDescription,
  });
}

export default async function Page({ params }: PageProps<"/templates/[slug]">) {
  const { slug } = await params;
  if (!isTemplateSlug(slug)) notFound();
  return <TemplateView locale="en" slug={slug} />;
}
