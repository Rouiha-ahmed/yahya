"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { deleteMediaIfUnreferenced } from "@/server/media/cleanup";
import { mediaFilenameFromUrl } from "@/server/media/storage";
import {
  parseVariantLines,
  productFormSchema,
  slugify,
} from "@/validators/product";

export type ProductActionState = {
  error?: string;
  fieldErrors?: Record<string, string[]>;
  values?: ProductFormValues;
  attempt?: number;
};

export type ProductFormValues = {
  id?: string;
  name: string;
  slug?: string;
  sku: string;
  barcode?: string;
  description: string;
  shortDescription?: string;
  categoryIds: string[];
  regularPrice: string;
  salePrice: string;
  purchaseCost: string;
  stockQuantity: string;
  lowStockThreshold: string;
  weightGrams?: string;
  status: string;
  isFeatured: boolean;
  imageUrls: string[];
  variants: string;
};

function values(formData: FormData): ProductFormValues {
  const imageUrls = [
    ...new Set(
      String(formData.get("imageUrls") ?? "")
        .split("\n")
        .map((url) => url.trim())
        .filter(Boolean),
    ),
  ];
  return {
    id: String(formData.get("id") || "") || undefined,
    name: String(formData.get("name") ?? ""),
    slug: String(formData.get("slug") ?? "") || undefined,
    sku: String(formData.get("sku") ?? ""),
    barcode: String(formData.get("barcode") ?? "") || undefined,
    description: String(formData.get("description") ?? ""),
    shortDescription:
      String(formData.get("shortDescription") ?? "") || undefined,
    categoryIds: [
      ...new Set(formData.getAll("categoryIds").map(String).filter(Boolean)),
    ],
    regularPrice: String(formData.get("regularPrice") ?? ""),
    salePrice: String(formData.get("salePrice") ?? ""),
    purchaseCost: String(formData.get("purchaseCost") ?? ""),
    stockQuantity: String(formData.get("stockQuantity") ?? "0"),
    lowStockThreshold:
      String(formData.get("lowStockThreshold") ?? "").trim() || "5",
    weightGrams: String(formData.get("weightGrams") ?? "") || undefined,
    status: String(formData.get("status") ?? "DRAFT"),
    isFeatured: formData.get("isFeatured") === "on",
    imageUrls,
    variants: String(formData.get("variants") ?? ""),
  };
}

function invalidState(
  previousState: ProductActionState,
  submittedValues: ProductFormValues,
  fieldErrors: Record<string, string[]>,
  error = "Vérifiez les champs indiqués ci-dessous.",
): ProductActionState {
  return {
    error,
    fieldErrors,
    values: submittedValues,
    attempt: (previousState.attempt ?? 0) + 1,
  };
}

export async function saveProductAction(
  previousState: ProductActionState,
  formData: FormData,
): Promise<ProductActionState> {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const submittedValues = values(formData);
  const parsed = productFormSchema.safeParse({
    ...submittedValues,
    variants: parseVariantLines(submittedValues.variants),
  });
  if (!parsed.success) {
    return invalidState(
      previousState,
      submittedValues,
      parsed.error.flatten().fieldErrors,
    );
  }
  const input = parsed.data;
  const slug = slugify(input.slug || input.name);
  if (!slug)
    return invalidState(previousState, submittedValues, {
      slug: ["Le slug du produit est invalide."],
    });
  const previousImageUrls = input.id
    ? (
        await db.productImage.findMany({
          where: { productId: input.id },
          select: { url: true },
        })
      ).map(({ url }) => url)
    : [];

  if (input.categoryIds.length) {
    const categories = await db.category.findMany({
      where: { id: { in: input.categoryIds } },
      select: { id: true, parentId: true, isActive: true },
    });
    if (categories.length !== input.categoryIds.length)
      return invalidState(previousState, submittedValues, {
        categoryIds: ["Une catégorie sélectionnée n’existe plus."],
      });
    const allCategories = await db.category.findMany({
      select: { id: true, parentId: true, isActive: true },
    });
    const byId = new Map(
      allCategories.map((category) => [category.id, category]),
    );
    for (const selected of categories) {
      const visited = new Set<string>();
      let current: typeof selected | undefined = selected;
      while (current) {
        if (!current.isActive)
          return invalidState(previousState, submittedValues, {
            categoryIds: [
              "Les produits ne peuvent être associés qu’à des branches actives.",
            ],
          });
        if (visited.has(current.id))
          return invalidState(previousState, submittedValues, {
            categoryIds: ["La hiérarchie des catégories est invalide."],
          });
        visited.add(current.id);
        current = current.parentId ? byId.get(current.parentId) : undefined;
      }
    }
  }

  const productConflicts = await db.product.findMany({
    where: {
      ...(input.id ? { id: { not: input.id } } : {}),
      OR: [
        { sku: input.sku },
        { slug },
        ...(input.barcode ? [{ barcode: input.barcode }] : []),
      ],
    },
    select: { sku: true, slug: true, barcode: true },
    take: 3,
  });
  const uniqueErrors: Record<string, string[]> = {};
  if (productConflicts.some((product) => product.sku === input.sku))
    uniqueErrors.sku = ["Ce SKU est déjà utilisé."];
  if (productConflicts.some((product) => product.slug === slug))
    uniqueErrors.slug = ["Ce slug est déjà utilisé."];
  if (
    input.barcode &&
    productConflicts.some((product) => product.barcode === input.barcode)
  )
    uniqueErrors.barcode = ["Ce code-barres est déjà utilisé."];

  const variantSkus = input.variants.map((variant) => variant.sku);
  if (variantSkus.length) {
    const conflictingVariant = await db.productVariant.findFirst({
      where: {
        sku: { in: variantSkus },
        ...(input.id ? { productId: { not: input.id } } : {}),
      },
      select: { sku: true },
    });
    if (conflictingVariant)
      uniqueErrors.variants = [
        `Le SKU de variante ${conflictingVariant.sku} est déjà utilisé.`,
      ];
  }
  if (Object.keys(uniqueErrors).length)
    return invalidState(previousState, submittedValues, uniqueErrors);

  try {
    const product = await db.$transaction(
      async (tx) => {
        const data = {
          name: input.name,
          slug,
          sku: input.sku,
          barcode: input.barcode || null,
          description: input.description,
          shortDescription: input.shortDescription || null,
          categoryId: input.categoryIds[0] || null,
          regularPrice: input.regularPrice,
          salePrice: input.salePrice ?? null,
          purchaseCost: input.purchaseCost ?? null,
          stockQuantity: input.stockQuantity,
          lowStockThreshold: input.lowStockThreshold,
          weightGrams: input.weightGrams ?? null,
          status: input.status,
          isFeatured: input.isFeatured,
        };
        const saved = input.id
          ? await tx.product.update({ where: { id: input.id }, data })
          : await tx.product.create({
              data: {
                ...data,
                sortOrder:
                  ((
                    await tx.product.aggregate({
                      _max: { sortOrder: true },
                    })
                  )._max.sortOrder ?? -1) + 1,
              },
            });

        await tx.productCategory.deleteMany({ where: { productId: saved.id } });
        if (input.categoryIds.length)
          await tx.productCategory.createMany({
            data: input.categoryIds.map((categoryId) => ({
              productId: saved.id,
              categoryId,
            })),
            skipDuplicates: true,
          });

        if (input.id) {
          await tx.productImage.deleteMany({ where: { productId: saved.id } });
          await tx.productVariant.updateMany({
            where: { productId: saved.id },
            data: { isActive: false },
          });
        }
        if (input.imageUrls.length) {
          await tx.productImage.createMany({
            data: input.imageUrls.map((url, sortOrder) => ({
              productId: saved.id,
              url,
              storageKey:
                mediaFilenameFromUrl(url) ?? `image-${saved.id}-${sortOrder}`,
              altText: saved.name,
              sortOrder,
            })),
          });
        }
        for (const variant of input.variants) {
          await tx.productVariant.upsert({
            where: { sku: variant.sku },
            update: {
              productId: saved.id,
              name: variant.name,
              stockQuantity: variant.stockQuantity,
              regularPrice: variant.regularPrice,
              optionValues: variant.options,
              isActive: true,
            },
            create: {
              productId: saved.id,
              name: variant.name,
              sku: variant.sku,
              stockQuantity: variant.stockQuantity,
              regularPrice: variant.regularPrice,
              optionValues: variant.options,
              isActive: true,
            },
          });
        }
        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            action: input.id ? "product.updated" : "product.created",
            resourceType: "Product",
            resourceId: saved.id,
            changes: { name: saved.name, sku: saved.sku, status: saved.status },
          },
        });
        return saved;
      },
      {
        isolationLevel: "Serializable",
        maxWait: 10_000,
        timeout: 30_000,
      },
    );
    await Promise.allSettled(
      previousImageUrls
        .filter((url) => !input.imageUrls.includes(url))
        .map((url) => deleteMediaIfUnreferenced(url)),
    );
    revalidatePath("/");
    revalidatePath("/", "layout");
    revalidatePath("/products");
    revalidatePath("/admin/products");
    redirect(`/admin/products/${product.id}?saved=1`);
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT")
      throw error;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const target = Array.isArray(error.meta?.target)
        ? error.meta.target.map(String)
        : [String(error.meta?.target ?? "")];
      const fieldErrors: Record<string, string[]> = {};
      if (target.some((field) => field.includes("sku")))
        fieldErrors.sku = ["Ce SKU est déjà utilisé."];
      if (target.some((field) => field.includes("slug")))
        fieldErrors.slug = ["Ce slug est déjà utilisé."];
      if (target.some((field) => field.includes("barcode")))
        fieldErrors.barcode = ["Ce code-barres est déjà utilisé."];
      return invalidState(
        previousState,
        submittedValues,
        Object.keys(fieldErrors).length
          ? fieldErrors
          : { sku: ["Ce SKU ou un SKU de variante est déjà utilisé."] },
      );
    }
    return invalidState(
      previousState,
      submittedValues,
      {},
      "Impossible d’enregistrer le produit.",
    );
  }
}

export async function archiveProductAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await db.$transaction([
    db.product.update({ where: { id }, data: { status: "ARCHIVED" } }),
    db.auditLog.create({
      data: {
        actorId: actor.id,
        action: "product.archived",
        resourceType: "Product",
        resourceId: id,
      },
    }),
  ]);
  revalidatePath("/");
  revalidatePath("/admin/products");
}

export async function duplicateProductAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const id = String(formData.get("id") ?? "");
  const source = await db.product.findUnique({
    where: { id },
    include: { images: true, variants: true, categories: true },
  });
  if (!source) return;
  const suffix = Date.now().toString(36).toUpperCase();
  const copy = await db.$transaction(
    async (tx) => {
      const maximum = await tx.product.aggregate({ _max: { sortOrder: true } });
      const saved = await tx.product.create({
        data: {
          name: `${source.name} (copie)`,
          slug: `${source.slug}-copie-${suffix.toLowerCase()}`,
          description: source.description,
          shortDescription: source.shortDescription,
          sku: `${source.sku}-COPY-${suffix}`,
          categoryId: source.categoryId,
          brandId: source.brandId,
          regularPrice: source.regularPrice,
          salePrice: source.salePrice,
          purchaseCost: source.purchaseCost,
          stockQuantity: 0,
          lowStockThreshold: source.lowStockThreshold,
          weightGrams: source.weightGrams,
          sortOrder: (maximum._max.sortOrder ?? -1) + 1,
          isFeatured: false,
          status: "DRAFT",
          seoTitle: source.seoTitle,
          seoDescription: source.seoDescription,
          images: {
            create: source.images.map((image, index) => ({
              url: image.url,
              storageKey: `copy-${suffix}-${index}`,
              altText: image.altText,
              sortOrder: image.sortOrder,
            })),
          },
          variants: {
            create: source.variants.map((variant) => ({
              name: variant.name,
              sku: `${variant.sku}-COPY-${suffix}`,
              optionValues: variant.optionValues as Record<string, string>,
              regularPrice: variant.regularPrice,
              salePrice: variant.salePrice,
              purchaseCost: variant.purchaseCost,
              stockQuantity: 0,
              lowStockThreshold: variant.lowStockThreshold,
              isActive: false,
            })),
          },
          categories: {
            create: source.categories.map((target) => ({
              category: { connect: { id: target.categoryId } },
            })),
          },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "product.duplicated",
          resourceType: "Product",
          resourceId: saved.id,
          metadata: { sourceId: id },
        },
      });
      return saved;
    },
    {
      isolationLevel: "Serializable",
      maxWait: 10_000,
      timeout: 30_000,
    },
  );
  revalidatePath("/admin/products");
  redirect(`/admin/products/${copy.id}/edit`);
}

export async function bulkProductAction(formData: FormData) {
  const actor = await requirePermission(PERMISSIONS.PRODUCTS_WRITE);
  const ids = formData.getAll("productIds").map(String).filter(Boolean);
  const action = String(formData.get("action") ?? "");
  if (!ids.length || !["ACTIVE", "DRAFT", "ARCHIVED"].includes(action)) return;
  await db.$transaction([
    db.product.updateMany({
      where: { id: { in: ids } },
      data: { status: action as "ACTIVE" | "DRAFT" | "ARCHIVED" },
    }),
    db.auditLog.create({
      data: {
        actorId: actor.id,
        action: "products.bulk-status",
        resourceType: "Product",
        changes: { ids, status: action },
      },
    }),
  ]);
  revalidatePath("/");
  revalidatePath("/admin/products");
}
