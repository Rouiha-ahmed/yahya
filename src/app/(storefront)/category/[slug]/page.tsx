import { notFound, redirect } from "next/navigation";
import { getPublicCategoryByPath } from "@/features/categories/service";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicCategoryByPath([slug]);
  if (!result) notFound();
  redirect(`/${result.category.path}`);
}
