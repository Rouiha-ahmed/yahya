import type { Prisma } from "@/generated/prisma/client";

export type StockAlertTarget = {
  productId: string;
  variantId?: string | null;
  name: string;
  sku: string;
  stock: number;
  threshold: number;
};

export async function syncStockAlert(
  tx: Prisma.TransactionClient,
  target: StockAlertTarget,
) {
  const targetKey = `${target.productId}:${target.variantId ?? "base"}`;
  await tx.notification.updateMany({
    where: {
      dedupeKey: { startsWith: `inventory:${targetKey}:` },
      readAt: null,
    },
    data: { readAt: new Date() },
  });
  if (target.stock > target.threshold) return;

  const outOfStock = target.stock === 0;
  const dedupeKey = `inventory:${targetKey}:${outOfStock ? "out" : "low"}`;
  await tx.notification.upsert({
    where: { dedupeKey },
    update: {
      type: outOfStock ? "ERROR" : "WARNING",
      title: outOfStock ? "Rupture de stock" : "Stock faible",
      message: `${target.name} (${target.sku}) : ${target.stock} unité(s) disponible(s).`,
      linkUrl: "/admin/inventory",
      readAt: null,
      createdAt: new Date(),
    },
    create: {
      dedupeKey,
      type: outOfStock ? "ERROR" : "WARNING",
      title: outOfStock ? "Rupture de stock" : "Stock faible",
      message: `${target.name} (${target.sku}) : ${target.stock} unité(s) disponible(s).`,
      linkUrl: "/admin/inventory",
    },
  });
}

export const movementLabels = {
  ENTRY: "Entrée de stock",
  EXIT: "Sortie de stock",
  ADJUSTMENT: "Correction de stock",
  SHIPMENT: "Expédition",
  RETURN: "Retour client",
  DAMAGE: "Produit endommagé",
} as const;
