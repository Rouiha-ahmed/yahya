import {
  InventoryDashboard,
  type InventoryLine,
} from "@/components/admin/inventory-dashboard";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export default async function InventoryPage() {
  await requirePermission(PERMISSIONS.INVENTORY_READ);
  const [products, movements] = await Promise.all([
    db.product.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: {
        id: true,
        name: true,
        sku: true,
        stockQuantity: true,
        lowStockThreshold: true,
        purchaseCost: true,
        category: { select: { id: true, name: true } },
        images: {
          select: { url: true },
          orderBy: { sortOrder: "asc" },
          take: 1,
        },
        variants: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            sku: true,
            stockQuantity: true,
            lowStockThreshold: true,
            purchaseCost: true,
          },
          orderBy: { name: "asc" },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    db.inventoryMovement.findMany({
      include: {
        product: { select: { name: true, sku: true } },
        variant: { select: { name: true, sku: true } },
        createdBy: { select: { name: true } },
        order: { select: { reference: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
  ]);

  const lines = products.flatMap<InventoryLine>((product) => {
    const common = {
      productId: product.id,
      productName: product.name,
      categoryId: product.category?.id ?? null,
      categoryName: product.category?.name ?? "Sans catégorie",
      imageUrl: product.images[0]?.url ?? "/image-placeholder.svg",
    };
    return product.variants.length
      ? product.variants.map((variant) => ({
          ...common,
          id: `${product.id}:${variant.id}`,
          variantId: variant.id,
          variantName: variant.name,
          sku: variant.sku,
          stock: variant.stockQuantity,
          threshold: variant.lowStockThreshold,
          unitCost: variant.purchaseCost ?? product.purchaseCost,
        }))
      : [
          {
            ...common,
            id: `${product.id}:base`,
            variantId: null,
            variantName: null,
            sku: product.sku,
            stock: product.stockQuantity,
            threshold: product.lowStockThreshold,
            unitCost: product.purchaseCost,
          },
        ];
  });

  return (
    <InventoryDashboard
      lines={lines}
      movements={movements.map((movement) => ({
        id: movement.id,
        productName: movement.product.name,
        variantName: movement.variant?.name ?? null,
        sku: movement.variant?.sku ?? movement.product.sku,
        type: movement.type,
        quantity: movement.quantity,
        quantityBefore: movement.quantityBefore,
        quantityAfter: movement.quantityAfter,
        reason: movement.reason,
        reference: movement.order?.reference ?? movement.reference,
        actorName: movement.createdBy?.name ?? "Système",
        createdAt: movement.createdAt.toISOString(),
      }))}
    />
  );
}
