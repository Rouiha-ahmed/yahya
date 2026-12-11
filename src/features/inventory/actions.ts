"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";

const schema = z.object({
  productId: z.string().min(1),
  variantId: z.string().optional(),
  quantity: z.coerce
    .number()
    .int()
    .refine((value) => value !== 0),
  reason: z.string().trim().min(3).max(300),
});

export async function adjustInventoryAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.INVENTORY_WRITE);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const { productId, variantId, quantity, reason } = parsed.data;
  await db.$transaction(async (tx) => {
    if (variantId) {
      const variant = await tx.productVariant.findUnique({
        where: { id: variantId },
      });
      if (
        !variant ||
        variant.productId !== productId ||
        variant.stockQuantity + quantity < 0
      )
        throw new Error("Ajustement de stock invalide");
      await tx.productVariant.update({
        where: { id: variantId },
        data: { stockQuantity: { increment: quantity } },
      });
    } else {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product || product.stockQuantity + quantity < 0)
        throw new Error("Ajustement de stock invalide");
      await tx.product.update({
        where: { id: productId },
        data: { stockQuantity: { increment: quantity } },
      });
    }
    await tx.inventoryMovement.create({
      data: {
        productId,
        variantId: variantId || null,
        type: "ADJUSTMENT",
        quantity,
        reason,
        createdById: actor.id,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "inventory.adjusted",
        resourceType: "Product",
        resourceId: variantId || productId,
        changes: { quantity, reason },
      },
    });
  });
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/products");
  revalidatePath("/products");
}
