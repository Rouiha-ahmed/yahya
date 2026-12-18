"use server";

import { revalidatePath } from "next/cache";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { canTransition } from "@/features/orders/status-machine";
import { createOrder } from "@/features/orders/checkout-service";
import { checkoutSchema } from "@/validators/checkout";
import { redirect } from "next/navigation";
import { syncStockAlert } from "@/features/inventory/service";

export async function updateOrderStatusAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.ORDERS_WRITE);
  const orderId = String(formData.get("orderId") ?? "");
  const toStatus = String(formData.get("status") ?? "") as OrderStatus;
  const note = String(formData.get("note") ?? "").trim() || undefined;
  await db.$transaction(
    async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: { include: { reservation: true } } },
      });
      if (!order) throw new Error("Commande introuvable");
      if (!canTransition(order.status, toStatus))
        throw new Error(`Transition ${order.status} → ${toStatus} interdite`);

      if (toStatus === "CANCELLED") {
        await tx.stockReservation.updateMany({
          where: { orderItem: { orderId }, status: "ACTIVE" },
          data: { status: "RELEASED", releasedAt: new Date() },
        });
      }
      if (toStatus === "SHIPPED") {
        for (const item of order.items) {
          const reservation = item.reservation;
          if (!reservation || reservation.status !== "ACTIVE") continue;
          const idempotencyKey = `shipment:${reservation.id}`;
          const duplicate = await tx.inventoryMovement.findUnique({
            where: { idempotencyKey },
            select: { id: true },
          });
          if (duplicate) {
            await tx.stockReservation.update({
              where: { id: reservation.id },
              data: { status: "CONSUMED", consumedAt: new Date() },
            });
            continue;
          }
          let before: number;
          let after: number;
          let stockName: string;
          let stockSku: string;
          let stockThreshold: number;
          if (reservation.variantId) {
            const variant = await tx.productVariant.findUnique({
              where: { id: reservation.variantId },
              select: {
                name: true,
                sku: true,
                stockQuantity: true,
                lowStockThreshold: true,
                product: { select: { name: true } },
              },
            });
            if (!variant)
              throw new Error(`Variante introuvable pour ${item.skuSnapshot}`);
            before = variant.stockQuantity;
            after = before - reservation.quantity;
            stockName = `${variant.product.name} — ${variant.name}`;
            stockSku = variant.sku;
            stockThreshold = variant.lowStockThreshold;
            const changed = await tx.productVariant.updateMany({
              where: {
                id: reservation.variantId,
                stockQuantity: before,
              },
              data: { stockQuantity: after },
            });
            if (after < 0 || changed.count !== 1)
              throw new Error(`Stock insuffisant pour ${item.skuSnapshot}`);
          } else {
            const product = await tx.product.findUnique({
              where: { id: reservation.productId },
              select: {
                name: true,
                sku: true,
                stockQuantity: true,
                lowStockThreshold: true,
              },
            });
            if (!product)
              throw new Error(`Produit introuvable pour ${item.skuSnapshot}`);
            before = product.stockQuantity;
            after = before - reservation.quantity;
            stockName = product.name;
            stockSku = product.sku;
            stockThreshold = product.lowStockThreshold;
            const changed = await tx.product.updateMany({
              where: {
                id: reservation.productId,
                stockQuantity: before,
              },
              data: { stockQuantity: after },
            });
            if (after < 0 || changed.count !== 1)
              throw new Error(`Stock insuffisant pour ${item.skuSnapshot}`);
          }
          await tx.inventoryMovement.create({
            data: {
              productId: reservation.productId,
              variantId: reservation.variantId,
              orderId,
              type: "SHIPMENT",
              quantity: -reservation.quantity,
              quantityBefore: before,
              quantityAfter: after,
              unitCostAmount: item.purchaseCostAmount,
              reason: "Expédition de commande",
              reference: reservation.id,
              idempotencyKey,
              createdById: actor.id,
            },
          });
          await syncStockAlert(tx, {
            productId: reservation.productId,
            variantId: reservation.variantId,
            name: stockName,
            sku: stockSku,
            stock: after,
            threshold: stockThreshold,
          });
          await tx.stockReservation.update({
            where: { id: reservation.id },
            data: { status: "CONSUMED", consumedAt: new Date() },
          });
        }
      }
      if (toStatus === "RETURNED") {
        for (const item of order.items) {
          const reservation = item.reservation;
          if (!reservation || reservation.status !== "CONSUMED") continue;
          const idempotencyKey = `return:${reservation.id}`;
          const restocked = await tx.inventoryMovement.findUnique({
            where: { idempotencyKey },
          });
          if (restocked) continue;
          let before: number;
          let after: number;
          let stockName: string;
          let stockSku: string;
          let stockThreshold: number;
          if (reservation.variantId) {
            const variant = await tx.productVariant.findUnique({
              where: { id: reservation.variantId },
              select: {
                name: true,
                sku: true,
                stockQuantity: true,
                lowStockThreshold: true,
                product: { select: { name: true } },
              },
            });
            if (!variant)
              throw new Error(`Variante introuvable pour ${item.skuSnapshot}`);
            before = variant.stockQuantity;
            after = before + reservation.quantity;
            stockName = `${variant.product.name} — ${variant.name}`;
            stockSku = variant.sku;
            stockThreshold = variant.lowStockThreshold;
            await tx.productVariant.update({
              where: { id: reservation.variantId },
              data: { stockQuantity: after },
            });
          } else {
            const product = await tx.product.findUnique({
              where: { id: reservation.productId },
              select: {
                name: true,
                sku: true,
                stockQuantity: true,
                lowStockThreshold: true,
              },
            });
            if (!product)
              throw new Error(`Produit introuvable pour ${item.skuSnapshot}`);
            before = product.stockQuantity;
            after = before + reservation.quantity;
            stockName = product.name;
            stockSku = product.sku;
            stockThreshold = product.lowStockThreshold;
            await tx.product.update({
              where: { id: reservation.productId },
              data: { stockQuantity: after },
            });
          }
          await tx.inventoryMovement.create({
            data: {
              productId: reservation.productId,
              variantId: reservation.variantId,
              orderId,
              type: "RETURN",
              quantity: reservation.quantity,
              quantityBefore: before,
              quantityAfter: after,
              unitCostAmount: item.purchaseCostAmount,
              reason: "Retour approuvé",
              reference: reservation.id,
              idempotencyKey,
              createdById: actor.id,
            },
          });
          await syncStockAlert(tx, {
            productId: reservation.productId,
            variantId: reservation.variantId,
            name: stockName,
            sku: stockSku,
            stock: after,
            threshold: stockThreshold,
          });
        }
      }

      const timestamp = new Date();
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: toStatus,
          ...(toStatus === "SHIPPED" ? { shippedAt: timestamp } : {}),
          ...(toStatus === "DELIVERED"
            ? {
                deliveredAt: timestamp,
                paymentStatus:
                  order.paymentMethod === "CASH_ON_DELIVERY"
                    ? "PAID"
                    : order.paymentStatus,
              }
            : {}),
          ...(toStatus === "CANCELLED" ? { cancelledAt: timestamp } : {}),
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus,
          note,
          changedById: actor.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "order.status-updated",
          resourceType: "Order",
          resourceId: orderId,
          changes: { from: order.status, to: toStatus },
        },
      });
    },
    { isolationLevel: "Serializable" },
  );
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/notifications");
  revalidatePath("/", "layout");
}

export async function updatePaymentStatusAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.ORDERS_WRITE);
  const orderId = String(formData.get("orderId") ?? "");
  const paymentStatus = String(
    formData.get("paymentStatus") ?? "",
  ) as PaymentStatus;
  if (!(["UNPAID", "PAID", "REFUNDED"] as string[]).includes(paymentStatus))
    return;
  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "order.payment-updated",
        resourceType: "Order",
        resourceId: orderId,
        changes: { paymentStatus },
      },
    });
  });
  revalidatePath("/admin");
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function createManualOrderAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.ORDERS_WRITE);
  const parsed = checkoutSchema.safeParse({
    idempotencyKey: String(formData.get("idempotencyKey") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    city: String(formData.get("city") ?? ""),
    address: String(formData.get("address") ?? ""),
    notes: String(formData.get("notes") ?? "") || undefined,
    items: [
      {
        productId: String(formData.get("productId") ?? ""),
        variantId: String(formData.get("variantId") ?? "") || undefined,
        quantity: Number(formData.get("quantity") ?? 1),
      },
    ],
  });
  if (!parsed.success) throw new Error("Informations de commande invalides.");
  const order = await createOrder(parsed.data);
  await db.auditLog.create({
    data: {
      actorId: actor.id,
      action: "order.created-manually",
      resourceType: "Order",
      resourceId: order.id,
    },
  });
  redirect(`/admin/orders/${order.id}`);
}

export async function editOrderDetailsAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.ORDERS_WRITE);
  const orderId = String(formData.get("orderId") ?? "");
  const data = {
    customerName: String(formData.get("customerName") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    city: String(formData.get("city") ?? "").trim(),
    deliveryAddress: String(formData.get("deliveryAddress") ?? "").trim(),
    internalNotes: String(formData.get("internalNotes") ?? "").trim() || null,
  };
  if (!data.customerName || !data.phone || !data.city || !data.deliveryAddress)
    throw new Error("Les informations de livraison sont obligatoires.");
  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "order.details-updated",
        resourceType: "Order",
        resourceId: orderId,
      },
    });
  });
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function bulkUpdateOrderStatusAction(formData: FormData) {
  await requirePermission(PERMISSIONS.ORDERS_WRITE);
  const status = String(formData.get("status") ?? "");
  const orderIds = formData.getAll("orderId").map(String).filter(Boolean);
  for (const orderId of orderIds) {
    const entry = new FormData();
    entry.set("orderId", orderId);
    entry.set("status", status);
    entry.set("note", "Mise à jour groupée");
    await updateOrderStatusAction(entry);
  }
}
