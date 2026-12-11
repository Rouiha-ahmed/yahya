import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, Copy, Pencil } from "lucide-react";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants, Button } from "@/components/ui/button";
import {
  archiveProductAction,
  duplicateProductAction,
} from "@/features/products/actions";

export default async function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  await requirePermission(PERMISSIONS.PRODUCTS_READ);
  const { id } = await params;
  const product = await db.product.findUnique({
    where: { id },
    include: {
      category: true,
      categories: { include: { category: true } },
      images: { orderBy: { sortOrder: "asc" } },
      variants: true,
    },
  });
  if (!product) notFound();
  const saved = (await searchParams).saved === "1";
  return (
    <div className="space-y-6">
      {saved && (
        <div className="border-primary/30 bg-primary/10 text-primary rounded-xl border p-4 text-sm">
          Produit enregistré.
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl font-extrabold">
              {product.name}
            </h1>
            <Badge>{product.status}</Badge>
          </div>
          <p className="text-muted-foreground mt-2 text-sm">
            {product.sku} ·{" "}
            {product.categories.length
              ? product.categories.map((item) => item.category.name).join(", ")
              : "Sans catégorie"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/products/${id}/edit`}
            className={buttonVariants({ variant: "outline" })}
          >
            <Pencil className="size-4" /> Modifier
          </Link>
          <form action={duplicateProductAction}>
            <input type="hidden" name="id" value={id} />
            <Button variant="outline">
              <Copy className="size-4" /> Dupliquer
            </Button>
          </form>
          {product.status !== "ARCHIVED" && (
            <form action={archiveProductAction}>
              <input type="hidden" name="id" value={id} />
              <Button variant="destructive">
                <Archive className="size-4" /> Archiver
              </Button>
            </form>
          )}
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <div className="bg-card rounded-2xl border p-6 md:col-span-2">
          <h2 className="font-semibold">Description</h2>
          <p className="text-muted-foreground mt-3 text-sm leading-7 whitespace-pre-wrap">
            {product.description}
          </p>
        </div>
        <div className="bg-card rounded-2xl border p-6">
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-muted-foreground">Prix</dt>
              <dd className="text-primary mt-1 text-lg font-bold">
                {formatMoney(product.salePrice ?? product.regularPrice)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Stock</dt>
              <dd className="mt-1 font-semibold">{product.stockQuantity}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Coût d’achat</dt>
              <dd className="mt-1 font-semibold">
                {product.purchaseCost ? formatMoney(product.purchaseCost) : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Variantes</dt>
              <dd className="mt-1 font-semibold">{product.variants.length}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
