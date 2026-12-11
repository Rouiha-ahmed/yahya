import { ProductForm } from "@/components/admin/product-form";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import {
  flattenCategoryTree,
  getCategoryTree,
} from "@/features/categories/service";

export default async function NewProductPage() {
  await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const categories = flattenCategoryTree(
    await getCategoryTree({ publicOnly: true }),
  ).map(({ id, name, parentId, path, depth }) => ({
    id,
    name,
    parentId,
    path,
    depth,
  }));
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Catalogue</p>
        <h1 className="font-display text-3xl font-extrabold">
          Nouveau produit
        </h1>
      </div>
      <ProductForm categories={categories} />
    </div>
  );
}
