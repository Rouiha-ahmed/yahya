"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { slugify } from "@/validators/product";

const schema = z.object({
  city: z.string().trim().min(2),
  cityAr: z.string().trim().optional(),
  fee: z.coerce.number().min(0),
  freeThreshold: z.coerce.number().min(0).optional(),
  minDays: z.coerce.number().int().min(0),
  maxDays: z.coerce.number().int().min(0),
});

export async function saveShippingZoneAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.SHIPPING_MANAGE);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const value = parsed.data;
  const code = String(formData.get("code") || slugify(value.city));
  const zone = await db.shippingZone.upsert({
    where: { code },
    update: {
      city: value.city,
      cityAr: value.cityAr,
      deliveryFeeAmount: Math.round(value.fee * 100),
      freeShippingThreshold: value.freeThreshold
        ? Math.round(value.freeThreshold * 100)
        : null,
      estimatedMinDays: value.minDays,
      estimatedMaxDays: value.maxDays,
      isActive: true,
    },
    create: {
      code,
      city: value.city,
      cityAr: value.cityAr,
      deliveryFeeAmount: Math.round(value.fee * 100),
      freeShippingThreshold: value.freeThreshold
        ? Math.round(value.freeThreshold * 100)
        : null,
      estimatedMinDays: value.minDays,
      estimatedMaxDays: value.maxDays,
    },
  });
  await db.auditLog.create({
    data: {
      actorId: actor.id,
      action: "shipping-zone.saved",
      resourceType: "ShippingZone",
      resourceId: zone.id,
    },
  });
  revalidatePath("/admin/shipping");
  revalidatePath("/cart");
  revalidatePath("/checkout");
}

export async function toggleShippingZoneAction(formData: FormData) {
  await requirePermission(PERMISSIONS.SHIPPING_MANAGE);
  const id = String(formData.get("id") ?? "");
  const zone = await db.shippingZone.findUnique({ where: { id } });
  if (zone)
    await db.shippingZone.update({
      where: { id },
      data: { isActive: !zone.isActive },
    });
  revalidatePath("/admin/shipping");
  revalidatePath("/cart");
}
