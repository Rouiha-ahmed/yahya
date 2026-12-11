import Link from "next/link";
import { Download, Plus, Search } from "lucide-react";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { bulkProductAction } from "@/features/products/actions";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 15;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission(PERMISSIONS.PRODUCTS_READ);
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const status =
    typeof params.status === "string" &&
    ["DRAFT", "ACTIVE", "ARCHIVED"].includes(params.status)
      ? (params.status as "DRAFT" | "ACTIVE" | "ARCHIVED")
      : undefined;
  const page = Math.max(1, Number(params.page) || 1);
  const where = {
    ...(status ? { status } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { sku: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [products, total] = await Promise.all([
    db.product.findMany({
      where,
      include: {
        category: { select: { name: true } },
        categories: { include: { category: { select: { name: true } } } },
      },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.product.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">Catalogue</p>
          <h1 className="font-display text-3xl font-extrabold">Produits</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {total} produit{total === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/api/admin/products/export"
            className={buttonVariants({ variant: "outline" })}
          >
            <Download className="size-4" /> Export CSV
          </Link>
          <Link href="/admin/products/new" className={buttonVariants()}>
            <Plus className="size-4" /> Nouveau produit
          </Link>
        </div>
      </div>
      <form className="bg-card grid gap-3 rounded-2xl border p-4 sm:grid-cols-[1fr_220px_auto]">
        <label className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input
            name="q"
            defaultValue={query}
            placeholder="Nom ou SKU"
            className="bg-background h-11 w-full rounded-xl border pr-3 pl-10 text-sm"
          />
        </label>
        <Select name="status" defaultValue={status ?? ""}>
          <option value="">Tous les statuts</option>
          <option value="ACTIVE">Publié</option>
          <option value="DRAFT">Brouillon</option>
          <option value="ARCHIVED">Archivé</option>
        </Select>
        <Button type="submit">Filtrer</Button>
      </form>
      <form
        action={bulkProductAction}
        className="bg-card overflow-hidden rounded-2xl border"
      >
        <div className="flex flex-wrap items-center gap-3 border-b p-3">
          <Select name="action" className="max-w-48" required>
            <option value="">Action groupée</option>
            <option value="ACTIVE">Publier</option>
            <option value="DRAFT">Mettre en brouillon</option>
            <option value="ARCHIVED">Archiver</option>
          </Select>
          <Button variant="outline" size="sm">
            Appliquer
          </Button>
        </div>
        {products.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/60 text-muted-foreground text-xs">
                <tr>
                  <th className="p-4">
                    <span className="sr-only">Sélection</span>
                  </th>
                  <th className="p-4">Produit</th>
                  <th className="p-4">Catégorie</th>
                  <th className="p-4">Prix</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Statut</th>
                  <th className="p-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id} className="border-t">
                    <td className="p-4">
                      <input
                        type="checkbox"
                        name="productIds"
                        value={product.id}
                        className="accent-primary size-4"
                      />
                    </td>
                    <td className="p-4">
                      <p className="font-semibold">{product.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {product.sku}
                      </p>
                    </td>
                    <td className="text-muted-foreground p-4">
                      {product.categories.length
                        ? product.categories
                            .map((item) => item.category.name)
                            .join(", ")
                        : "—"}
                    </td>
                    <td className="p-4 font-semibold">
                      {formatMoney(product.salePrice ?? product.regularPrice)}
                    </td>
                    <td className="p-4">
                      <span
                        className={
                          product.stockQuantity <= product.lowStockThreshold
                            ? "font-semibold text-amber-600"
                            : ""
                        }
                      >
                        {product.stockQuantity}
                      </span>
                    </td>
                    <td className="p-4">
                      <Badge
                        className={
                          product.status === "ACTIVE"
                            ? "bg-primary/10 text-primary"
                            : product.status === "ARCHIVED"
                              ? "bg-destructive/10 text-destructive"
                              : ""
                        }
                      >
                        {product.status}
                      </Badge>
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/admin/products/${product.id}`}
                        className="text-primary font-semibold"
                      >
                        Voir
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-muted-foreground p-12 text-center text-sm">
            Aucun produit ne correspond aux filtres.
          </div>
        )}
      </form>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          Page {page} sur {pages}
        </span>
        <div className="flex gap-2">
          <Link
            aria-disabled={page <= 1}
            href={`/admin/products?q=${encodeURIComponent(query)}&status=${status ?? ""}&page=${Math.max(1, page - 1)}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              page <= 1 && "pointer-events-none opacity-50",
            )}
          >
            Précédent
          </Link>
          <Link
            aria-disabled={page >= pages}
            href={`/admin/products?q=${encodeURIComponent(query)}&status=${status ?? ""}&page=${Math.min(pages, page + 1)}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              page >= pages && "pointer-events-none opacity-50",
            )}
          >
            Suivant
          </Link>
        </div>
      </div>
    </div>
  );
}
