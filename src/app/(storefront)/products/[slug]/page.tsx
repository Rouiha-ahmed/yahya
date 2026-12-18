import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { db } from "@/server/db";
import { ProductActions } from "@/components/storefront/product-actions";
import { ProductCard } from "@/components/storefront/product-card";
import { formatMoney } from "@/lib/utils";
import { ProductViewEvent } from "@/components/storefront/analytics-events";
import { ProductImageGallery } from "@/components/storefront/product-image-gallery";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await db.product.findFirst({
    where: { slug, status: "ACTIVE" },
    select: {
      name: true,
      seoTitle: true,
      seoDescription: true,
      shortDescription: true,
    },
  });
  return product
    ? {
        title: product.seoTitle || product.name,
        description: product.seoDescription || product.shortDescription,
      }
    : {};
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await db.product.findFirst({
    where: { slug, status: "ACTIVE" },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { isActive: true }, orderBy: { name: "asc" } },
      category: true,
      categories: { include: { category: true } },
    },
  });
  if (!product) notFound();
  const related = await db.product.findMany({
    where: {
      status: "ACTIVE",
      id: { not: product.id },
      ...(product.categories.length
        ? {
            categories: {
              some: {
                categoryId: {
                  in: product.categories.map((item) => item.categoryId),
                },
              },
            },
          }
        : {}),
    },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      variants: { where: { isActive: true }, select: { stockQuantity: true } },
    },
    take: 4,
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return (
    <>
      <ProductViewEvent
        event={{
          currency: "MAD",
          value: (product.salePrice ?? product.regularPrice) / 100,
          items: [
            {
              id: product.id,
              name: product.name,
              category: product.category?.name,
              quantity: 1,
              unitPrice: (product.salePrice ?? product.regularPrice) / 100,
            },
          ],
        }}
      />
      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:px-8">
        <ProductImageGallery
          key={product.id}
          images={product.images}
          productName={product.name}
        />
        <div className="lg:py-6">
          <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">
            {product.category?.name ?? "Sélection Glow"}
          </p>
          <h1 className="font-display mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">
            {product.name}
          </h1>
          <div className="mt-5 flex items-center gap-3">
            <span className="font-display text-primary text-3xl font-extrabold">
              {formatMoney(product.salePrice ?? product.regularPrice)}
            </span>
            {product.salePrice && (
              <span className="text-muted-foreground text-lg line-through">
                {formatMoney(product.regularPrice)}
              </span>
            )}
          </div>
          <p className="text-muted-foreground mt-6 text-sm leading-7 whitespace-pre-line">
            {product.description}
          </p>
          <div className="my-7 border-t" />
          <ProductActions
            product={{
              id: product.id,
              name: product.name,
              slug: product.slug,
              sku: product.sku,
              stockQuantity: product.stockQuantity,
              regularPrice: product.regularPrice,
              salePrice: product.salePrice,
              imageUrl: product.images[0]?.url,
              category: product.category?.name,
              variants: product.variants,
            }}
          />
          <div className="text-muted-foreground mt-8 grid gap-3 text-sm">
            <p className="flex items-center gap-3">
              <Truck className="text-primary size-4" /> Livraison partout au
              Maroc
            </p>
            <p className="flex items-center gap-3">
              <PackageCheck className="text-primary size-4" /> Paiement à la
              livraison
            </p>
            <p className="flex items-center gap-3">
              <ShieldCheck className="text-primary size-4" /> Commande et
              données sécurisées
            </p>
          </div>
        </div>
      </section>
      {related.length > 0 && (
        <section className="bg-card border-t">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
            <h2 className="font-display text-3xl font-extrabold">
              Vous aimerez aussi
            </h2>
            <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
