"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";

export type SettingsState = { error?: string; success?: string };
const schema = z.object({
  storeName: z.string().trim().min(2).max(120),
  logoUrl: z.string().trim().url().optional().or(z.literal("")),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  announcementFr: z.string().trim().max(250).optional(),
  announcementAr: z.string().trim().max(250).optional(),
  contactEmail: z.string().trim().email().optional().or(z.literal("")),
  contactPhone: z.string().trim().max(30).optional(),
  whatsappNumber: z.string().trim().max(30).optional(),
  facebook: z.string().trim().url().optional().or(z.literal("")),
  instagram: z.string().trim().url().optional().or(z.literal("")),
  privacy: z.string().trim().max(10_000).optional(),
  terms: z.string().trim().max(10_000).optional(),
  shippingReturns: z.string().trim().max(10_000).optional(),
});

export async function saveStoreSettingsAction(
  _state: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const actor = await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { error: "Vérifiez les informations et les URLs." };
  const value = parsed.data;
  const settings = await db.storeSettings.upsert({
    where: { key: "default" },
    update: {
      storeName: value.storeName,
      logoUrl: value.logoUrl || null,
      primaryColor: value.primaryColor,
      secondaryColor: value.secondaryColor,
      announcementFr: value.announcementFr || null,
      announcementAr: value.announcementAr || null,
      contactEmail: value.contactEmail || null,
      contactPhone: value.contactPhone || null,
      whatsappNumber: value.whatsappNumber || null,
      socialLinks: {
        facebook: value.facebook || "",
        instagram: value.instagram || "",
      },
      policies: {
        privacy: value.privacy || "",
        terms: value.terms || "",
        shippingReturns: value.shippingReturns || "",
      },
    },
    create: {
      key: "default",
      storeName: value.storeName,
      logoUrl: value.logoUrl || null,
      primaryColor: value.primaryColor,
      secondaryColor: value.secondaryColor,
      announcementFr: value.announcementFr || null,
      announcementAr: value.announcementAr || null,
      contactEmail: value.contactEmail || null,
      contactPhone: value.contactPhone || null,
      whatsappNumber: value.whatsappNumber || null,
      socialLinks: {
        facebook: value.facebook || "",
        instagram: value.instagram || "",
      },
      policies: {
        privacy: value.privacy || "",
        terms: value.terms || "",
        shippingReturns: value.shippingReturns || "",
      },
    },
  });
  await db.auditLog.create({
    data: {
      actorId: actor.id,
      action: "store-settings.updated",
      resourceType: "StoreSettings",
      resourceId: settings.id,
    },
  });
  revalidatePath("/", "layout");
  revalidatePath("/admin/settings");
  return { success: "Paramètres enregistrés." };
}
