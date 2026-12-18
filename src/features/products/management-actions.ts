"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { deleteMediaIfUnreferenced } from "@/server/media/cleanup";

const productIdsSchema = z
  .array(z.string().trim().min(1))
  .max(10_000)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "La liste contient des produits en double.",
  });

export type ProductManagementState = {
  success?: string;
  error?: string;
  productIds?: string[];
  archivedCount?: number;
  deletedCount?: number;
};

function refreshProductViews() {
  revalidatePath("/", "layout");
  revalidatePath("/products");
  revalidatePath("/admin/products");
}

async function serializable<T>(
  callback: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await db.$transaction(callback, {
        isolationLevel: "Serializable",
        maxWait: 10_000,
        timeout: 30_000,
      });
    } catch (error) {
      if (
        attempt < 2 &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      ) {
        continue;
      }
      throw error;
    }
  }
  throw new Error("PRODUCT_TRANSACTION_RETRY_EXHAUSTED");
}

async function writeProductOrder(
  tx: Prisma.TransactionClient,
  productIds: string[],
) {
  // Move through a collision-free temporary range before assigning final unique positions.
  for (const [index, id] of productIds.entries()) {
    await tx.product.update({
      where: { id },
      data: { sortOrder: -2_000_000_000 + index },
    });
  }
  for (const [sortOrder, id] of productIds.entries()) {
    await tx.product.update({ where: { id }, data: { sortOrder } });
  }
}

async function assertCompleteProductSet(
  tx: Prisma.TransactionClient,
  productIds: string[],
) {
  const current = await tx.product.findMany({ select: { id: true } });
  if (
    current.length !== productIds.length ||
    current.some(({ id }) => !productIds.includes(id))
  ) {
    throw new Error("PRODUCT_SET_CHANGED");
  }
}

export async function saveProductOrderAction(
  input: unknown,
): Promise<ProductManagementState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const parsed = productIdsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Ordre des produits invalide.",
    };
  }

  try {
    await serializable(async (tx) => {
      await assertCompleteProductSet(tx, parsed.data);
      await writeProductOrder(tx, parsed.data);
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "products.order-updated",
          resourceType: "Product",
          changes: { productIds: parsed.data },
        },
      });
    });
    refreshProductViews();
    return {
      success: "Ordre des produits enregistré.",
      productIds: parsed.data,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error && error.message === "PRODUCT_SET_CHANGED"
          ? "La liste des produits a changé. Rechargez la page avant de réessayer."
          : "Impossible d’enregistrer l’ordre des produits.",
    };
  }
}

export async function resetProductOrderAction(): Promise<ProductManagementState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  try {
    const productIds = await serializable(async (tx) => {
      const products = await tx.product.findMany({
        select: { id: true },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      });
      const ids = products.map(({ id }) => id);
      await writeProductOrder(tx, ids);
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "products.order-reset",
          resourceType: "Product",
          changes: { productIds: ids },
        },
      });
      return ids;
    });
    refreshProductViews();
    return {
      success: "Ordre réinitialisé du plus récent au plus ancien.",
      productIds,
    };
  } catch {
    return { error: "Impossible de réinitialiser l’ordre des produits." };
  }
}

export async function deleteProductsAction(
  input: unknown,
): Promise<ProductManagementState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const parsed = productIdsSchema.safeParse(input);
  if (!parsed.success || !parsed.data.length)
    return { error: "Sélection de produits invalide." };

  try {
    const result = await serializable(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: parsed.data } },
        select: {
          id: true,
          name: true,
          images: { select: { url: true } },
          variants: {
            select: {
              _count: {
                select: {
                  orderItems: true,
                  inventoryMovements: true,
                  reservations: true,
                },
              },
            },
          },
          _count: {
            select: {
              orderItems: true,
              inventoryMovements: true,
              reservations: true,
              reviews: true,
            },
          },
        },
      });
      if (products.length !== parsed.data.length)
        throw new Error("PRODUCT_SET_CHANGED");

      const archivedIds: string[] = [];
      const deletedIds: string[] = [];
      const deletedImageUrls: string[] = [];

      for (const product of products) {
        const hasVariantHistory = product.variants.some(
          (variant) =>
            variant._count.orderItems > 0 ||
            variant._count.inventoryMovements > 0 ||
            variant._count.reservations > 0,
        );
        const hasHistory =
          product._count.orderItems > 0 ||
          product._count.inventoryMovements > 0 ||
          product._count.reservations > 0 ||
          product._count.reviews > 0 ||
          hasVariantHistory;

        if (hasHistory) {
          await tx.product.update({
            where: { id: product.id },
            data: { status: "ARCHIVED" },
          });
          archivedIds.push(product.id);
        } else {
          await tx.product.delete({ where: { id: product.id } });
          deletedIds.push(product.id);
          deletedImageUrls.push(...product.images.map(({ url }) => url));
        }
      }

      if (deletedIds.length) {
        const remaining = await tx.product.findMany({
          select: { id: true },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        });
        await writeProductOrder(
          tx,
          remaining.map(({ id }) => id),
        );
      }

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "products.delete-requested",
          resourceType: "Product",
          changes: { requestedIds: parsed.data, archivedIds, deletedIds },
        },
      });
      return { archivedIds, deletedIds, deletedImageUrls };
    });

    await Promise.allSettled(
      result.deletedImageUrls.map((url) => deleteMediaIfUnreferenced(url)),
    );
    refreshProductViews();
    const parts = [
      result.deletedIds.length
        ? `${result.deletedIds.length} produit(s) supprimé(s)`
        : "",
      result.archivedIds.length
        ? `${result.archivedIds.length} produit(s) archivé(s) pour préserver l’historique`
        : "",
    ].filter(Boolean);
    return {
      success: `${parts.join(" ; ")}.`,
      deletedCount: result.deletedIds.length,
      archivedCount: result.archivedIds.length,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error && error.message === "PRODUCT_SET_CHANGED"
          ? "Un produit sélectionné n’existe plus. Rechargez la page."
          : "Impossible de supprimer les produits sélectionnés.",
    };
  }
}
