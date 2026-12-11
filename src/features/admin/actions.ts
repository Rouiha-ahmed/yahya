"use server";

import { revalidatePath } from "next/cache";
import { hashPassword } from "@/server/auth/password";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";
import type { ReviewStatus, RoleName } from "@/generated/prisma/enums";

export async function saveCustomerNotesAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.CUSTOMERS_READ);
  const customerId = String(formData.get("customerId") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const suspicious = formData.get("isSuspicious") === "on";
  await db.$transaction([
    db.customer.update({
      where: { id: customerId },
      data: { notes, isSuspicious: suspicious },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.id,
        action: "customer.updated",
        resourceType: "Customer",
        resourceId: customerId,
        changes: { notes: Boolean(notes), isSuspicious: suspicious },
      },
    }),
  ]);
  revalidatePath(`/admin/customers/${customerId}`);
}

export async function createAdminUserAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.USERS_MANAGE);
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const roleName = String(formData.get("role") ?? "") as RoleName;
  if (name.length < 2 || !email.includes("@") || password.length < 12)
    throw new Error(
      "Nom, e-mail ou mot de passe invalide (12 caractères minimum).",
    );
  const role = await db.role.findUniqueOrThrow({ where: { name: roleName } });
  const user = await db.user.create({
    data: {
      name,
      email,
      passwordHash: await hashPassword(password),
      roles: { create: { roleId: role.id } },
    },
  });
  await db.auditLog.create({
    data: {
      actorId: actor.id,
      action: "user.created",
      resourceType: "User",
      resourceId: user.id,
      changes: { role: roleName },
    },
  });
  revalidatePath("/admin/users");
}

export async function updateAdminUserAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.USERS_MANAGE);
  const userId = String(formData.get("userId") ?? "");
  const roleName = String(formData.get("role") ?? "") as RoleName;
  const isActive = formData.get("isActive") === "on";
  if (userId === actor.id && !isActive)
    throw new Error("Vous ne pouvez pas désactiver votre propre compte.");
  const role = await db.role.findUniqueOrThrow({ where: { name: roleName } });
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { isActive } });
    await tx.userRole.deleteMany({ where: { userId } });
    await tx.userRole.create({ data: { userId, roleId: role.id } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "user.updated",
        resourceType: "User",
        resourceId: userId,
        changes: { role: roleName, isActive },
      },
    });
  });
  revalidatePath("/admin/users");
}

export async function moderateReviewAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.REVIEWS_MANAGE);
  const reviewId = String(formData.get("reviewId") ?? "");
  const status = String(formData.get("status") ?? "") as ReviewStatus;
  if (!(["PENDING", "APPROVED", "REJECTED"] as string[]).includes(status))
    throw new Error("Statut d’avis invalide.");
  await db.$transaction([
    db.review.update({ where: { id: reviewId }, data: { status } }),
    db.auditLog.create({
      data: {
        actorId: actor.id,
        action: "review.moderated",
        resourceType: "Review",
        resourceId: reviewId,
        changes: { status },
      },
    }),
  ]);
  revalidatePath("/admin/reviews");
}

export async function markNotificationsReadAction() {
  const actor = await requirePermission(PERMISSIONS.DASHBOARD_READ);
  await db.notification.updateMany({
    where: { OR: [{ userId: actor.id }, { userId: null }], readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/admin/notifications");
}

export async function createBannerAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.STORE_MANAGE);
  const title = String(formData.get("title") ?? "").trim();
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  if (!title || !URL.canParse(imageUrl)) throw new Error("Bannière invalide.");
  const banner = await db.banner.create({
    data: {
      title,
      subtitle: String(formData.get("subtitle") ?? "").trim() || null,
      imageUrl,
      linkUrl: String(formData.get("linkUrl") ?? "").trim() || null,
      sortOrder: Number(formData.get("sortOrder") ?? 0),
      isActive: formData.get("isActive") === "on",
    },
  });
  await db.auditLog.create({
    data: {
      actorId: actor.id,
      action: "banner.created",
      resourceType: "Banner",
      resourceId: banner.id,
    },
  });
  revalidatePath("/");
  revalidatePath("/admin/store-design");
}

export async function toggleBannerAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.STORE_MANAGE);
  const id = String(formData.get("id") ?? "");
  const banner = await db.banner.findUniqueOrThrow({ where: { id } });
  await db.$transaction([
    db.banner.update({ where: { id }, data: { isActive: !banner.isActive } }),
    db.auditLog.create({
      data: {
        actorId: actor.id,
        action: "banner.toggled",
        resourceType: "Banner",
        resourceId: id,
        changes: { isActive: !banner.isActive },
      },
    }),
  ]);
  revalidatePath("/");
  revalidatePath("/admin/store-design");
}
