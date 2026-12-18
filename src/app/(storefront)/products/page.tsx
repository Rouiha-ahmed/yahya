import Link from "next/link";
import { Search } from "lucide-react";
import { db } from "@/server/db";
import { ProductCard } from "@/components/storefront/product-card";
import { Select } from "@/components/ui/select";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  flattenCategoryTree,
  getCategoryDescendantIds,
  getCategoryTree,
  findCategoryByPath,
} from "@/features/categories/service";
import { SearchEvent } from "@/components/storefront/analytics-events";

const PAGE_SIZE = 12;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const category = typeof params.category === "string" ? params.category : "";
  const sort = typeof params.sort === "string" ? params.sort : "manual";
  const page = Math.max(1, Number(params.page) || 1);
  const categoryTree = await getCategoryTree({ publicOnly: true });
  const selectedCategory = category
    ? findCategoryByPath(categoryTree, category.split("/").filter(Boolean))
    : null;
  const categoryIds = selectedCategory
    ? getCategoryDescendantIds(selectedCategory)
    : [];
  const where = {
    status: "ACTIVE" as const,
    ...(category
      ? {
          categories: {
            some: { categoryId: { in: categoryIds } },
          },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
            { sku: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const orderBy =
    sort === "price-asc"
      ? [{ regularPrice: "asc" as const }, { sortOrder: "asc" as const }]
      : sort === "price-desc"
        ? [{ regularPrice: "desc" as const }, { sortOrder: "asc" as const }]
        : sort === "newest"
          ? [{ createdAt: "desc" as const }, { id: "asc" as const }]
          : [{ sortOrder: "asc" as const }, { id: "asc" as const }];
  const [products, total] = await Promise.all([
    db.product.findMany({
      where,
      include: {
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        variants: {
          where: { isActive: true },
          select: { stockQuantity: true },
        },
      },
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.product.count({ where }),
  ]);
  const categories = flattenCategoryTree(categoryTree);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const queryString = (nextPage: number) =>
    new URLSearchParams({
      ...(q ? { q } : {}),
      ...(category ? { category } : {}),
      ...(sort ? { sort } : {}),
      page: String(nextPage),
    }).toString();
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {q && <SearchEvent searchString={q} />}
      <div className="max-w-2xl">
        <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">
          Catalogue
        </p>
        <h1 className="font-display mt-2 text-4xl font-extrabold">
          Tous les produits
        </h1>
        <p className="text-muted-foreground mt-3 text-sm">
          {total} résultat{total === 1 ? "" : "s"}
        </p>
      </div>
      <form className="bg-card mt-8 grid gap-3 rounded-2xl border p-4 md:grid-cols-[1fr_220px_190px_auto]">
        <label className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Rechercher…"
            className="bg-background h-11 w-full rounded-xl border pr-3 pl-10 text-sm"
          />
        </label>
        <Select name="category" defaultValue={category}>
          <option value="">Toutes les catégories</option>
          {categories.map((item) => (
            <option key={item.id} value={item.path}>
              {"— ".repeat(item.depth)}
              {item.name}
            </option>
          ))}
        </Select>
        <Select name="sort" defaultValue={sort}>
          <option value="manual">Ordre recommandé</option>
          <option value="newest">Plus récents</option>
          <option value="price-asc">Prix croissant</option>
          <option value="price-desc">Prix décroissant</option>
        </Select>
        <Button>Appliquer</Button>
      </form>
      {products.length ? (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed p-14 text-center">
          <p className="text-muted-foreground text-sm">
            Aucun produit ne correspond à votre recherche.
          </p>
          <Link
            href="/products"
            className="text-primary mt-3 inline-block text-sm font-semibold"
          >
            Réinitialiser
          </Link>
        </div>
      )}
      <div className="mt-10 flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          Page {page} sur {pages}
        </p>
        <div className="flex gap-2">
          <Link
            href={`/products?${queryString(Math.max(1, page - 1))}`}
            aria-disabled={page <= 1}
            className={cn(
              buttonVariants({ variant: "outline" }),
              page <= 1 && "pointer-events-none opacity-50",
            )}
          >
            Précédent
          </Link>
          <Link
            href={`/products?${queryString(Math.min(pages, page + 1))}`}
            aria-disabled={page >= pages}
            className={cn(
              buttonVariants({ variant: "outline" }),
              page >= pages && "pointer-events-none opacity-50",
            )}
          >
            Suivant
          </Link>
        </div>
      </div>
    </section>
  );
}
