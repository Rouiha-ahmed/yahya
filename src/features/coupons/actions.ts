"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";

const schema = z.object({
  code: z.string().trim().min(2).max(50),
  type: z.enum(["PERCENTAGE", "FIXED_AMOUNT", "FREE_SHIPPING"]),
  value: z.coerce.number().min(0),
  minimum: z.coerce.number().min(0).optional(),
  usageLimit: z.coerce.number().int().positive().optional(),
  expiresAt: z.string().optional(),
});

export async function createCouponAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.COUPONS_MANAGE);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const value = parsed.data;
  const coupon = await db.coupon.create({
    data: {
      code: value.code.toUpperCase(),
      type: value.type,
      value:
        value.type === "PERCENTAGE"
          ? Math.round(value.value)
          : Math.round(value.value * 100),
      minimumOrderAmount: value.minimum
        ? Math.round(value.minimum * 100)
        : null,
      usageLimit: value.usageLimit,
      expiresAt: value.expiresAt ? new Date(value.expiresAt) : null,
      isActive: true,
    },
  });
  await db.auditLog.create({
    data: {
      actorId: actor.id,
      action: "coupon.created",
      resourceType: "Coupon",
      resourceId: coupon.id,
    },
  });
  revalidatePath("/admin/coupons");
}

export async function toggleCouponAction(formData: FormData) {
  await requirePermission(PERMISSIONS.COUPONS_MANAGE);
  const id = String(formData.get("id") ?? "");
  const coupon = await db.coupon.findUnique({ where: { id } });
  if (coupon)
    await db.coupon.update({
      where: { id },
      data: { isActive: !coupon.isActive },
    });
  revalidatePath("/admin/coupons");
}
