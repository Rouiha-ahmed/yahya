import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  flattenCategoryTree,
  getCategoryTree,
} from "@/features/categories/service";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const { id } = await params;
  const [product, categoryTree] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: true,
        categories: { select: { categoryId: true } },
      },
    }),
    getCategoryTree({ publicOnly: true }),
  ]);
  if (!product) notFound();
  const categories = flattenCategoryTree(categoryTree).map(
    ({ id, name, parentId, path, depth }) => ({
      id,
      name,
      parentId,
      path,
      depth,
    }),
  );
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Catalogue</p>
        <h1 className="font-display text-3xl font-extrabold">
          Modifier {product.name}
        </h1>
      </div>
      <ProductForm product={product} categories={categories} />
    </div>
  );
}
