import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StorefrontCategoryPage } from "@/components/storefront/category-page";
import { getPublicCategoryByPath } from "@/features/categories/service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicCategoryByPath(slug);
  if (!result) return {};
  return {
    title: result.category.seoTitle || result.category.name,
    description:
      result.category.seoDescription ||
      result.category.description ||
      undefined,
    alternates: { canonical: `/${result.category.path}` },
  };
}

export default async function CategoryPathPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const result = await getPublicCategoryByPath(slug);
  if (!result) notFound();
  return <StorefrontCategoryPage {...result} searchParams={searchParams} />;
}
