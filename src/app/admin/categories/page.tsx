import { CategoryManager } from "@/components/admin/category-manager";
import { getCategoryTree } from "@/features/categories/service";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";

export default async function CategoriesPage() {
  await requirePermission(PERMISSIONS.PRODUCTS_READ);
  const tree = await getCategoryTree();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Catalogue</p>
        <h1 className="font-display text-3xl font-extrabold">Catégories</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl text-sm">
          Gérez une hiérarchie sans limite de profondeur. Les chemins, menus et
          pages de la boutique sont mis à jour automatiquement.
        </p>
      </div>
      <CategoryManager tree={tree} />
    </div>
  );
}
