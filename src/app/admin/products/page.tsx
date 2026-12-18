import Link from "next/link";
import { ArrowLeft, Download, ListOrdered, Plus, Search } from "lucide-react";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import {
  ProductOrderManager,
  type OrderableProduct,
} from "@/components/admin/product-order-manager";
import {
  ProductsTable,
  type AdminProductRow,
} from "@/components/admin/products-table";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 15;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission(PERMISSIONS.PRODUCTS_READ);
  const params = await searchParams;
  const ordering = params.mode === "order";

  if (ordering) {
    const products = await db.product.findMany({
      select: {
        id: true,
        name: true,
        sku: true,
        status: true,
        sortOrder: true,
      },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    });
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-primary text-sm font-medium">Catalogue</p>
            <h1 className="font-display text-3xl font-extrabold">
              Ordre des produits
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Faites glisser les lignes ou saisissez leur position.
            </p>
          </div>
          <Link
            href="/admin/products"
            className={buttonVariants({ variant: "outline" })}
          >
            <ArrowLeft className="size-4" /> Retour aux produits
          </Link>
        </div>
        <ProductOrderManager products={products as OrderableProduct[]} />
      </div>
    );
  }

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
        categories: { include: { category: { select: { name: true } } } },
      },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.product.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rows: AdminProductRow[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    categoryNames: product.categories.map((item) => item.category.name),
    regularPrice: product.regularPrice,
    salePrice: product.salePrice,
    stockQuantity: product.stockQuantity,
    lowStockThreshold: product.lowStockThreshold,
    status: product.status,
    sortOrder: product.sortOrder,
  }));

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
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/products?mode=order"
            className={buttonVariants({ variant: "outline" })}
          >
            <ListOrdered className="size-4" /> Gérer l’ordre
          </Link>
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
      <ProductsTable products={rows} />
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
