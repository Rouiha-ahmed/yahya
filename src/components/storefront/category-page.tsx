import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import type { CategoryTreeNode } from "@/features/categories/service";
import { db } from "@/server/db";
import { ProductCard } from "@/components/storefront/product-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { StoreImage } from "@/components/ui/store-image";

const PAGE_SIZE = 12;

export async function StorefrontCategoryPage({
  category,
  ancestors,
  descendantIds,
  searchParams,
}: {
  category: CategoryTreeNode;
  ancestors: CategoryTreeNode[];
  descendantIds: string[];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const sort = typeof params.sort === "string" ? params.sort : "manual";
  const page = Math.max(1, Number(params.page) || 1);
  const where = {
    status: "ACTIVE" as const,
    categories: { some: { categoryId: { in: descendantIds } } },
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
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
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hrefForPage = (nextPage: number) => {
    const query = new URLSearchParams({
      ...(q ? { q } : {}),
      sort,
      page: String(nextPage),
    });
    return `/${category.path}?${query.toString()}`;
  };

  return (
    <>
      <section className="bg-card border-b">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <nav
            aria-label="Fil d’Ariane"
            className="text-muted-foreground flex flex-wrap items-center gap-1 text-xs"
          >
            <Link href="/" className="hover:text-primary">
              Accueil
            </Link>
            {ancestors.map((item, index) => (
              <span key={item.id} className="flex items-center gap-1">
                <ChevronRight className="size-3" />
                {index === ancestors.length - 1 ? (
                  <span aria-current="page">{item.name}</span>
                ) : (
                  <Link href={`/${item.path}`} className="hover:text-primary">
                    {item.name}
                  </Link>
                )}
              </span>
            ))}
          </nav>
          <div className="mt-6 grid items-center gap-8 md:grid-cols-[1fr_320px]">
            <div>
              <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">
                Catégorie
              </p>
              <h1 className="font-display mt-2 text-4xl font-extrabold sm:text-5xl">
                {category.name}
              </h1>
              {category.description && (
                <p className="text-muted-foreground mt-4 max-w-2xl text-sm leading-7">
                  {category.description}
                </p>
              )}
              <p className="text-muted-foreground mt-4 text-sm">
                {total} produit{total === 1 ? "" : "s"}
              </p>
            </div>
            {category.imageUrl && (
              <div className="bg-muted relative aspect-[4/3] overflow-hidden rounded-2xl">
                <StoreImage
                  src={category.imageUrl}
                  alt={category.name}
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 320px"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {category.children.length > 0 && (
          <div className="mb-10">
            <h2 className="font-display text-2xl font-extrabold">
              Explorer {category.name}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {category.children.map((child) => (
                <Link
                  key={child.id}
                  href={`/${child.path}`}
                  className="bg-card hover:border-primary/40 group flex items-center gap-4 rounded-2xl border p-3 transition"
                >
                  <div className="bg-muted relative size-16 shrink-0 overflow-hidden rounded-xl">
                    {child.imageUrl && (
                      <StoreImage
                        src={child.imageUrl}
                        alt=""
                        fill
                        className="object-cover"
                        sizes="64px"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="group-hover:text-primary truncate font-semibold">
                      {child.name}
                    </p>
                    <p className="text-muted-foreground mt-1 text-xs">
                      {child.totalProductCount} produit(s)
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        <form className="bg-card grid gap-3 rounded-2xl border p-4 md:grid-cols-[1fr_200px_auto]">
          <label className="relative">
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <input
              name="q"
              defaultValue={q}
              placeholder={`Rechercher dans ${category.name}…`}
              className="bg-background h-11 w-full rounded-xl border pr-3 pl-10 text-sm"
            />
          </label>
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
          <div className="text-muted-foreground mt-8 rounded-2xl border border-dashed p-14 text-center text-sm">
            Aucun produit ne correspond à cette catégorie.
          </div>
        )}

        {pages > 1 && (
          <div className="mt-10 flex items-center justify-between">
            <p className="text-muted-foreground text-sm">
              Page {page} sur {pages}
            </p>
            <div className="flex gap-2">
              <Link
                href={hrefForPage(Math.max(1, page - 1))}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  page <= 1 && "pointer-events-none opacity-50",
                )}
              >
                Précédent
              </Link>
              <Link
                href={hrefForPage(Math.min(pages, page + 1))}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  page >= pages && "pointer-events-none opacity-50",
                )}
              >
                Suivant
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
