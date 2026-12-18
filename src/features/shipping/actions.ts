"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { slugify } from "@/validators/product";
import { shippingZoneSchema } from "@/validators/shipping";

export type ShippingActionState = {
  success?: string;
  error?: string;
  fieldErrors?: Record<string, string[]>;
  archived?: boolean;
};

function values(formData: FormData) {
  return {
    city: formData.get("city"),
    cityAr: formData.get("cityAr"),
    fee: formData.get("fee"),
    freeThreshold: formData.get("freeThreshold"),
    minDays: formData.get("minDays"),
    maxDays: formData.get("maxDays"),
    isActive: formData.get("isActive") === "on",
  };
}

function refreshShippingViews() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/shipping");
  revalidatePath("/admin/orders/new");
  revalidatePath("/cart");
  revalidatePath("/checkout");
  revalidatePath("/shipping-returns");
}

export async function saveShippingZoneAction(
  formData: FormData,
): Promise<ShippingActionState> {
  const actor = await requirePermission(PERMISSIONS.SHIPPING_MANAGE);
  const id = String(formData.get("id") ?? "").trim();
  const parsed = shippingZoneSchema.safeParse(values(formData));
  if (!parsed.success) {
    return {
      error: "Vérifiez les informations de la ville.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const input = parsed.data;
  const current = id
    ? await db.shippingZone.findUnique({ where: { id } })
    : null;
  if (id && !current) return { error: "Cette ville n’existe plus." };
  const code = current?.code ?? slugify(input.city);
  if (!code) return { error: "Le code de la ville est invalide." };

  const duplicate = await db.shippingZone.findFirst({
    where: {
      ...(id ? { id: { not: id } } : {}),
      OR: [{ code }, { city: { equals: input.city, mode: "insensitive" } }],
    },
    select: { id: true },
  });
  if (duplicate) {
    return {
      error: "Cette ville existe déjà.",
      fieldErrors: { city: ["Cette ville existe déjà."] },
    };
  }

  try {
    const zone = await db.$transaction(async (tx) => {
      const data = {
        city: input.city,
        cityAr: input.cityAr ?? null,
        deliveryFeeAmount: Math.round(input.fee * 100),
        freeShippingThreshold:
          input.freeThreshold === undefined
            ? null
            : Math.round(input.freeThreshold * 100),
        estimatedMinDays: input.minDays,
        estimatedMaxDays: input.maxDays,
        isActive: input.isActive,
        archivedAt: input.isActive ? null : (current?.archivedAt ?? null),
      };
      const saved = id
        ? await tx.shippingZone.update({ where: { id }, data })
        : await tx.shippingZone.create({ data: { code, ...data } });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: id ? "shipping-zone.updated" : "shipping-zone.created",
          resourceType: "ShippingZone",
          resourceId: saved.id,
          changes: {
            city: saved.city,
            isActive: saved.isActive,
            deliveryFeeAmount: saved.deliveryFeeAmount,
          },
        },
      });
      return saved;
    });
    refreshShippingViews();
    return {
      success: id
        ? `Livraison pour ${zone.city} mise à jour.`
        : `Ville ${zone.city} ajoutée.`,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "Cette ville ou ce code existe déjà." };
    }
    return { error: "Impossible d’enregistrer cette ville." };
  }
}

export async function toggleShippingZoneAction(
  formData: FormData,
): Promise<ShippingActionState> {
  const actor = await requirePermission(PERMISSIONS.SHIPPING_MANAGE);
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Ville invalide." };
  try {
    const zone = await db.$transaction(async (tx) => {
      const current = await tx.shippingZone.findUnique({ where: { id } });
      if (!current) throw new Error("SHIPPING_ZONE_NOT_FOUND");
      const saved = await tx.shippingZone.update({
        where: { id },
        data: {
          isActive: !current.isActive,
          ...(!current.isActive ? { archivedAt: null } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: saved.isActive
            ? "shipping-zone.activated"
            : "shipping-zone.deactivated",
          resourceType: "ShippingZone",
          resourceId: saved.id,
        },
      });
      return saved;
    });
    refreshShippingViews();
    return {
      success: `${zone.city} est maintenant ${zone.isActive ? "active" : "inactive"}.`,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error && error.message === "SHIPPING_ZONE_NOT_FOUND"
          ? "Cette ville n’existe plus."
          : "Impossible de modifier le statut de la ville.",
    };
  }
}

export async function deleteShippingZoneAction(
  formData: FormData,
): Promise<ShippingActionState> {
  const actor = await requirePermission(PERMISSIONS.SHIPPING_MANAGE);
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Ville invalide." };
  try {
    const result = await db.$transaction(
      async (tx) => {
        const zone = await tx.shippingZone.findUnique({ where: { id } });
        if (!zone) throw new Error("SHIPPING_ZONE_NOT_FOUND");
        const historicalOrders = await tx.order.count({
          where: { city: { equals: zone.city, mode: "insensitive" } },
        });
        if (historicalOrders > 0) {
          await tx.shippingZone.update({
            where: { id },
            data: { isActive: false, archivedAt: new Date() },
          });
        } else {
          await tx.shippingZone.delete({ where: { id } });
        }
        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            action: historicalOrders
              ? "shipping-zone.archived"
              : "shipping-zone.deleted",
            resourceType: "ShippingZone",
            resourceId: id,
            metadata: { city: zone.city, historicalOrders },
          },
        });
        return { city: zone.city, archived: historicalOrders > 0 };
      },
      {
        isolationLevel: "Serializable",
        maxWait: 10_000,
        timeout: 20_000,
      },
    );
    refreshShippingViews();
    return {
      archived: result.archived,
      success: result.archived
        ? `${result.city} a été archivée pour préserver l’historique des commandes.`
        : `${result.city} a été supprimée.`,
    };
  } catch (error) {
    return {
      error:
        error instanceof Error && error.message === "SHIPPING_ZONE_NOT_FOUND"
          ? "Cette ville n’existe plus."
          : "Impossible de supprimer cette ville.",
    };
  }
}
