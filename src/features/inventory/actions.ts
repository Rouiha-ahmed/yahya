"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { syncStockAlert } from "@/features/inventory/service";
import {
  inventoryAdjustmentSchema,
  inventoryDelta,
  stockThresholdSchema,
} from "@/validators/inventory";

export type InventoryActionState = {
  success?: string;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  duplicate?: boolean;
};

function refreshInventoryViews() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/products");
  revalidatePath("/admin/notifications");
}

async function serializable<T>(operation: () => Promise<T>) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < 2
      ) {
        continue;
      }
      throw error;
    }
  }
  throw new Error("INVENTORY_TRANSACTION_FAILED");
}

export async function adjustInventoryAction(
  formData: FormData,
): Promise<InventoryActionState> {
  const actor = await requirePermission(PERMISSIONS.INVENTORY_WRITE);
  const parsed = inventoryAdjustmentSchema.safeParse({
    productId: formData.get("productId"),
    variantId: formData.get("variantId"),
    kind: formData.get("kind"),
    quantity: formData.get("quantity"),
    reason: formData.get("reason"),
    reference: formData.get("reference"),
    idempotencyKey: formData.get("idempotencyKey"),
  });
  if (!parsed.success) {
    return {
      error: "Vérifiez les informations de l’ajustement.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const input = parsed.data;
  try {
    const result = await serializable(() =>
      db.$transaction(
        async (tx) => {
          const existing = await tx.inventoryMovement.findUnique({
            where: { idempotencyKey: input.idempotencyKey },
            select: { id: true },
          });
          if (existing) return { duplicate: true };

          const product = await tx.product.findUnique({
            where: { id: input.productId },
            select: {
              id: true,
              name: true,
              sku: true,
              stockQuantity: true,
              lowStockThreshold: true,
              purchaseCost: true,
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
              },
            },
          });
          if (!product) throw new Error("PRODUCT_NOT_FOUND");

          const delta = inventoryDelta(input.kind, input.quantity);
          let before: number;
          let after: number;
          let name: string;
          let sku: string;
          let threshold: number;
          let unitCost: number | null;

          if (input.variantId) {
            const variant = product.variants.find(
              (candidate) => candidate.id === input.variantId,
            );
            if (!variant) throw new Error("VARIANT_NOT_FOUND");
            before = variant.stockQuantity;
            after = before + delta;
            if (after < 0) throw new Error("NEGATIVE_STOCK");
            const updated = await tx.productVariant.updateMany({
              where: { id: variant.id, stockQuantity: before },
              data: { stockQuantity: after },
            });
            if (updated.count !== 1) throw new Error("STOCK_CONFLICT");
            name = `${product.name} — ${variant.name}`;
            sku = variant.sku;
            threshold = variant.lowStockThreshold;
            unitCost = variant.purchaseCost ?? product.purchaseCost;
          } else {
            if (product.variants.length > 0) {
              throw new Error("VARIANT_REQUIRED");
            }
            before = product.stockQuantity;
            after = before + delta;
            if (after < 0) throw new Error("NEGATIVE_STOCK");
            const updated = await tx.product.updateMany({
              where: { id: product.id, stockQuantity: before },
              data: { stockQuantity: after },
            });
            if (updated.count !== 1) throw new Error("STOCK_CONFLICT");
            name = product.name;
            sku = product.sku;
            threshold = product.lowStockThreshold;
            unitCost = product.purchaseCost;
          }

          const movement = await tx.inventoryMovement.create({
            data: {
              productId: product.id,
              variantId: input.variantId ?? null,
              type: input.kind,
              quantity: delta,
              quantityBefore: before,
              quantityAfter: after,
              unitCostAmount: unitCost,
              reason: input.reason,
              reference: input.reference ?? null,
              idempotencyKey: input.idempotencyKey,
              createdById: actor.id,
            },
          });
          await syncStockAlert(tx, {
            productId: product.id,
            variantId: input.variantId,
            name,
            sku,
            stock: after,
            threshold,
          });
          await tx.auditLog.create({
            data: {
              actorId: actor.id,
              action: "inventory.adjusted",
              resourceType: "InventoryMovement",
              resourceId: movement.id,
              changes: { before, delta, after, type: input.kind },
              metadata: {
                productId: product.id,
                variantId: input.variantId ?? null,
                reference: input.reference ?? null,
              },
            },
          });
          return { duplicate: false };
        },
        {
          isolationLevel: "Serializable",
          maxWait: 10_000,
          timeout: 20_000,
        },
      ),
    );

    refreshInventoryViews();
    return result.duplicate
      ? {
          duplicate: true,
          success: "Cet ajustement a déjà été enregistré.",
        }
      : { success: "Le stock a été ajusté et le mouvement enregistré." };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        duplicate: true,
        success: "Cet ajustement a déjà été enregistré.",
      };
    }
    const message = error instanceof Error ? error.message : "";
    const known: Record<string, string> = {
      PRODUCT_NOT_FOUND: "Ce produit n’existe plus.",
      VARIANT_NOT_FOUND: "Cette variante n’existe plus ou est inactive.",
      VARIANT_REQUIRED: "Sélectionnez une variante pour ce produit.",
      NEGATIVE_STOCK: "Cet ajustement rendrait le stock négatif.",
      STOCK_CONFLICT:
        "Le stock a changé pendant l’opération. Vérifiez-le puis réessayez.",
    };
    return { error: known[message] ?? "Impossible d’ajuster le stock." };
  }
}

export async function updateLowStockThresholdAction(
  formData: FormData,
): Promise<InventoryActionState> {
  const actor = await requirePermission(PERMISSIONS.INVENTORY_WRITE);
  const parsed = stockThresholdSchema.safeParse({
    productId: formData.get("productId"),
    variantId: formData.get("variantId"),
    threshold: formData.get("threshold"),
  });
  if (!parsed.success) {
    return {
      error: "Le seuil de stock est invalide.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await serializable(() =>
      db.$transaction(
        async (tx) => {
          const product = await tx.product.findUnique({
            where: { id: parsed.data.productId },
            select: {
              id: true,
              name: true,
              sku: true,
              stockQuantity: true,
              variants: {
                where: parsed.data.variantId
                  ? { id: parsed.data.variantId }
                  : { id: "__none__" },
                select: {
                  id: true,
                  name: true,
                  sku: true,
                  stockQuantity: true,
                },
              },
            },
          });
          if (!product) throw new Error("PRODUCT_NOT_FOUND");
          const variant = parsed.data.variantId ? product.variants[0] : null;
          if (parsed.data.variantId && !variant) {
            throw new Error("VARIANT_NOT_FOUND");
          }
          if (variant) {
            await tx.productVariant.update({
              where: { id: variant.id },
              data: { lowStockThreshold: parsed.data.threshold },
            });
          } else {
            await tx.product.update({
              where: { id: product.id },
              data: { lowStockThreshold: parsed.data.threshold },
            });
          }
          await syncStockAlert(tx, {
            productId: product.id,
            variantId: variant?.id,
            name: variant ? `${product.name} — ${variant.name}` : product.name,
            sku: variant?.sku ?? product.sku,
            stock: variant?.stockQuantity ?? product.stockQuantity,
            threshold: parsed.data.threshold,
          });
          await tx.auditLog.create({
            data: {
              actorId: actor.id,
              action: "inventory.threshold-updated",
              resourceType: variant ? "ProductVariant" : "Product",
              resourceId: variant?.id ?? product.id,
              changes: { lowStockThreshold: parsed.data.threshold },
            },
          });
        },
        {
          isolationLevel: "Serializable",
          maxWait: 10_000,
          timeout: 20_000,
        },
      ),
    );
    refreshInventoryViews();
    return { success: "Le seuil de stock faible a été mis à jour." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return {
      error:
        message === "PRODUCT_NOT_FOUND"
          ? "Ce produit n’existe plus."
          : message === "VARIANT_NOT_FOUND"
            ? "Cette variante n’existe plus."
            : "Impossible de mettre à jour le seuil.",
    };
  }
}
