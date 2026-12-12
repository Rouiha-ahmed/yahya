import { z } from "zod";

const webUrl = z
  .url()
  .refine(
    (value) => value.startsWith("https://") || value.startsWith("http://"),
    {
      message: "URL web invalide",
    },
  );

const storedImageUrl = z.union([
  webUrl,
  z
    .string()
    .regex(
      /^\/(?:api\/media\/[a-zA-Z0-9._-]+|uploads\/(?:products|categories)\/[a-zA-Z0-9._-]+)$/,
    ),
]);

const money = z
  .string()
  .trim()
  .regex(/^\d+(?:[.,]\d{1,2})?$/, "Montant invalide")
  .transform((value) => Math.round(Number(value.replace(",", ".")) * 100));

const optionalMoney = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .pipe(money.optional());

export const productFormSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(2).max(180),
    slug: z.string().trim().max(200).optional(),
    sku: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .transform((value) => value.toUpperCase()),
    barcode: z.string().trim().max(80).optional(),
    description: z.string().trim().min(10),
    shortDescription: z.string().trim().max(300).optional(),
    categoryIds: z.array(z.string().min(1)).max(30),
    regularPrice: money,
    salePrice: optionalMoney,
    purchaseCost: optionalMoney,
    stockQuantity: z.coerce.number().int().min(0).max(1_000_000),
    lowStockThreshold: z.coerce.number().int().min(0).max(1_000_000),
    weightGrams: z.coerce.number().int().positive().optional(),
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
    isFeatured: z.boolean(),
    imageUrls: z.array(storedImageUrl).max(12),
    variants: z.array(
      z.object({
        name: z.string().min(1),
        sku: z
          .string()
          .min(2)
          .transform((value) => value.toUpperCase()),
        stockQuantity: z.number().int().min(0),
        regularPrice: z.number().int().positive().optional(),
        options: z.record(z.string(), z.string()),
      }),
    ),
  })
  .refine((value) => !value.salePrice || value.salePrice < value.regularPrice, {
    path: ["salePrice"],
    message: "Le prix promotionnel doit être inférieur au prix normal",
  });

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2).max(100),
  nameAr: z.string().trim().max(100).optional(),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  imageUrl: z.union([storedImageUrl, z.literal("")]).optional(),
  parentId: z.string().trim().optional(),
  isActive: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(1_000_000),
  seoTitle: z.string().trim().max(180).optional(),
  seoDescription: z.string().trim().max(500).optional(),
});

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function parseVariantLines(value: string) {
  if (!value.trim()) return [];
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, sku, stock = "0", price = "", color = "", size = ""] = line
        .split("|")
        .map((part) => part.trim());
      return {
        name: name ?? "",
        sku: sku ?? "",
        stockQuantity: Number(stock),
        regularPrice: price
          ? Math.round(Number(price.replace(",", ".")) * 100)
          : undefined,
        options: Object.fromEntries(
          [
            ["color", color],
            ["size", size],
          ].filter((entry): entry is [string, string] => Boolean(entry[1])),
        ),
      };
    });
}

export type ProductFormInput = z.infer<typeof productFormSchema>;
