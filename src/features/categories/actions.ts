"use server";

import { revalidatePath } from "next/cache";
import { categoryFormSchema, slugify } from "@/validators/product";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { Prisma } from "@/generated/prisma/client";
import { deleteMediaIfUnreferenced } from "@/server/media/cleanup";
import {
  categoryNeedsReassignment,
  isReservedCategoryRootSlug,
  wouldCreateCategoryCycle,
} from "@/features/categories/service";

export type CategoryActionState = { error?: string; success?: string };

function categoryValues(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    nameAr: String(formData.get("nameAr") ?? "") || undefined,
    slug: String(formData.get("slug") ?? "") || undefined,
    description: String(formData.get("description") ?? "") || undefined,
    imageUrl: String(formData.get("imageUrl") ?? "") || undefined,
    parentId: String(formData.get("parentId") ?? "") || undefined,
    isActive: formData.get("isActive") === "on",
    sortOrder: String(formData.get("sortOrder") ?? "0"),
    seoTitle: String(formData.get("seoTitle") ?? "") || undefined,
    seoDescription: String(formData.get("seoDescription") ?? "") || undefined,
  };
}

function refreshCategoryViews() {
  revalidatePath("/", "layout");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
}

async function siblingSlugExists(
  slug: string,
  parentId: string | null,
  excludeId?: string,
) {
  return db.category.findFirst({
    where: {
      slug,
      parentId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
}

export async function createCategoryAction(
  _state: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const parsed = categoryFormSchema.safeParse(categoryValues(formData));
  if (!parsed.success)
    return { error: "Vérifiez les informations de la catégorie." };

  const input = parsed.data;
  const slug = slugify(input.slug || input.name);
  if (!slug) return { error: "Le slug de la catégorie est invalide." };
  const parentId = input.parentId || null;
  if (!parentId && isReservedCategoryRootSlug(slug))
    return { error: "Ce slug est réservé par une page de la boutique." };
  if (parentId) {
    const parent = await db.category.findUnique({
      where: { id: parentId },
      select: { id: true },
    });
    if (!parent) return { error: "La catégorie parente n’existe plus." };
  }
  if (await siblingSlugExists(slug, parentId))
    return { error: "Ce slug existe déjà au même niveau." };

  try {
    const category = await db.category.create({
      data: {
        name: input.name,
        nameAr: input.nameAr || null,
        slug,
        description: input.description || null,
        imageUrl: input.imageUrl || null,
        parentId,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
        seoTitle: input.seoTitle || null,
        seoDescription: input.seoDescription || null,
      },
    });
    await db.auditLog.create({
      data: {
        actorId: actor.id,
        action: "category.created",
        resourceType: "Category",
        resourceId: category.id,
        changes: { name: category.name, parentId: category.parentId },
      },
    });
    refreshCategoryViews();
    return { success: "Catégorie créée." };
  } catch {
    return { error: "Impossible de créer la catégorie." };
  }
}

export async function updateCategoryAction(
  _state: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const id = String(formData.get("id") ?? "");
  const parsed = categoryFormSchema.safeParse(categoryValues(formData));
  if (!id || !parsed.success)
    return { error: "Vérifiez les informations de la catégorie." };
  const current = await db.category.findUnique({ where: { id } });
  if (!current) return { error: "Cette catégorie n’existe plus." };

  const input = parsed.data;
  const slug = slugify(input.slug || input.name);
  const parentId = input.parentId || null;
  if (!parentId && isReservedCategoryRootSlug(slug))
    return { error: "Ce slug est réservé par une page de la boutique." };
  const categories = await db.category.findMany({
    select: { id: true, parentId: true },
  });
  if (wouldCreateCategoryCycle(categories, id, parentId))
    return {
      error:
        "Une catégorie ne peut pas devenir l’enfant d’un de ses descendants.",
    };
  if (parentId && !categories.some((category) => category.id === parentId))
    return { error: "La catégorie parente n’existe plus." };
  if (await siblingSlugExists(slug, parentId, id))
    return { error: "Ce slug existe déjà au même niveau." };

  try {
    await db.$transaction([
      db.category.update({
        where: { id },
        data: {
          name: input.name,
          nameAr: input.nameAr || null,
          slug,
          description: input.description || null,
          imageUrl: input.imageUrl || null,
          parentId,
          isActive: input.isActive,
          sortOrder: input.sortOrder,
          seoTitle: input.seoTitle || null,
          seoDescription: input.seoDescription || null,
        },
      }),
      db.auditLog.create({
        data: {
          actorId: actor.id,
          action: "category.updated",
          resourceType: "Category",
          resourceId: id,
          changes: { name: input.name, slug, parentId },
        },
      }),
    ]);
    if (current.imageUrl && current.imageUrl !== (input.imageUrl || null)) {
      await Promise.allSettled([deleteMediaIfUnreferenced(current.imageUrl)]);
    }
    refreshCategoryViews();
    return { success: "Catégorie mise à jour." };
  } catch {
    return { error: "Impossible de mettre à jour la catégorie." };
  }
}

export async function toggleCategoryAction(
  formData: FormData,
): Promise<CategoryActionState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const id = String(formData.get("id") ?? "");
  const category = await db.category.findUnique({ where: { id } });
  if (!category) return { error: "Cette catégorie n’existe plus." };
  await db.$transaction([
    db.category.update({
      where: { id },
      data: { isActive: !category.isActive },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.id,
        action: "category.toggled",
        resourceType: "Category",
        resourceId: id,
        changes: { isActive: !category.isActive },
      },
    }),
  ]);
  refreshCategoryViews();
  return {
    success: category.isActive ? "Catégorie désactivée." : "Catégorie activée.",
  };
}

export async function moveCategoryAction(
  formData: FormData,
): Promise<CategoryActionState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const id = String(formData.get("id") ?? "");
  const direction = String(formData.get("direction") ?? "");
  if (direction !== "up" && direction !== "down")
    return { error: "Direction de tri invalide." };
  const result = await db.$transaction(
    async (tx) => {
      const category = await tx.category.findUnique({ where: { id } });
      if (!category) throw new Error("CATEGORY_NOT_FOUND");
      const siblings = await tx.category.findMany({
        where: { parentId: category.parentId },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
        select: { id: true },
      });
      const index = siblings.findIndex((item) => item.id === id);
      const target = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || target < 0 || target >= siblings.length) return false;
      const reordered = [...siblings];
      [reordered[index], reordered[target]] = [
        reordered[target]!,
        reordered[index]!,
      ];
      for (const [sortOrder, item] of reordered.entries()) {
        await tx.category.update({
          where: { id: item.id },
          data: { sortOrder },
        });
      }
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "category.reordered",
          resourceType: "Category",
          resourceId: id,
          changes: { direction },
        },
      });
      return true;
    },
    { isolationLevel: "Serializable" },
  );
  refreshCategoryViews();
  return {
    success: result
      ? "Ordre mis à jour."
      : "La catégorie est déjà à cette extrémité.",
  };
}

export async function relocateCategoryAction(
  formData: FormData,
): Promise<CategoryActionState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const id = String(formData.get("id") ?? "");
  const parentId = String(formData.get("parentId") ?? "") || null;
  const requestedPosition = Number(formData.get("position") ?? 0);
  if (!id || !Number.isInteger(requestedPosition) || requestedPosition < 0) {
    return { error: "La destination ou la position est invalide." };
  }
  try {
    await db.$transaction(
      async (tx) => {
        const categories = await tx.category.findMany({
          select: { id: true, parentId: true },
        });
        const category = categories.find((item) => item.id === id);
        if (!category) throw new Error("CATEGORY_NOT_FOUND");
        if (parentId && !categories.some((item) => item.id === parentId)) {
          throw new Error("PARENT_NOT_FOUND");
        }
        if (wouldCreateCategoryCycle(categories, id, parentId)) {
          throw new Error("CATEGORY_CYCLE");
        }

        const sourceParentId = category.parentId;
        const destination = await tx.category.findMany({
          where: { parentId, id: { not: id } },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
          select: { id: true },
        });
        const position = Math.min(requestedPosition, destination.length);
        destination.splice(position, 0, { id });
        await tx.category.update({ where: { id }, data: { parentId } });
        for (const [sortOrder, item] of destination.entries()) {
          await tx.category.update({
            where: { id: item.id },
            data: { sortOrder },
          });
        }
        if (sourceParentId !== parentId) {
          const source = await tx.category.findMany({
            where: { parentId: sourceParentId },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
            select: { id: true },
          });
          for (const [sortOrder, item] of source.entries()) {
            await tx.category.update({
              where: { id: item.id },
              data: { sortOrder },
            });
          }
        }
        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            action: "category.relocated",
            resourceType: "Category",
            resourceId: id,
            changes: { fromParentId: sourceParentId, parentId, position },
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    refreshCategoryViews();
    return { success: "Catégorie déplacée et ordre mis à jour." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "CATEGORY_NOT_FOUND")
      return { error: "Cette catégorie n’existe plus." };
    if (message === "PARENT_NOT_FOUND")
      return { error: "La catégorie parente n’existe plus." };
    if (message === "CATEGORY_CYCLE")
      return {
        error: "Ce déplacement créerait une boucle dans l’arborescence.",
      };
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return { error: "L’arborescence a changé. Réessayez le déplacement." };
    }
    return { error: "Impossible de déplacer la catégorie." };
  }
}

export async function deleteCategoryAction(
  formData: FormData,
): Promise<CategoryActionState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const id = String(formData.get("id") ?? "");
  const replacementId = String(formData.get("replacementId") ?? "") || null;
  const category = await db.category.findUnique({
    where: { id },
    include: {
      children: { select: { id: true } },
      products: { select: { productId: true } },
      primaryProducts: { select: { id: true } },
    },
  });
  if (!category) return { error: "Cette catégorie n’existe plus." };

  const productIds = [
    ...new Set([
      ...category.products.map((item) => item.productId),
      ...category.primaryProducts.map((item) => item.id),
    ]),
  ];
  const hasDependencies = categoryNeedsReassignment(
    category.children.length,
    productIds.length,
  );
  if (hasDependencies && !replacementId)
    return {
      error:
        "Cette catégorie contient des produits ou des sous-catégories. Choisissez une catégorie de réaffectation.",
    };

  if (replacementId) {
    const categories = await db.category.findMany({
      select: { id: true, parentId: true },
    });
    if (!categories.some((item) => item.id === replacementId))
      return { error: "La catégorie de réaffectation n’existe plus." };
    if (wouldCreateCategoryCycle(categories, id, replacementId))
      return {
        error: "La réaffectation vers cette catégorie créerait une boucle.",
      };
  }

  await db.$transaction(async (tx) => {
    if (replacementId) {
      if (productIds.length)
        await tx.productCategory.createMany({
          data: productIds.map((productId) => ({
            productId,
            categoryId: replacementId,
          })),
          skipDuplicates: true,
        });
      await tx.product.updateMany({
        where: { categoryId: id },
        data: { categoryId: replacementId },
      });
      await tx.category.updateMany({
        where: { parentId: id },
        data: { parentId: replacementId },
      });
    }
    await tx.category.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "category.deleted",
        resourceType: "Category",
        resourceId: id,
        metadata: { replacementId, productCount: productIds.length },
      },
    });
  });
  if (category.imageUrl) {
    await Promise.allSettled([deleteMediaIfUnreferenced(category.imageUrl)]);
  }
  refreshCategoryViews();
  return { success: "Catégorie supprimée en toute sécurité." };
}
