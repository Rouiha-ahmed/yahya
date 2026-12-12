import { z } from "zod";

const LOCAL_IMAGE_URL =
  /^\/(?:api\/media\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}\.(?:jpe?g|png|webp|avif)|uploads\/(?:products|categories)\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}\.(?:jpe?g|png|webp|avif))$/i;

const storedImageUrl = z
  .string()
  .trim()
  .refine((value) => {
    if (LOCAL_IMAGE_URL.test(value)) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }, "Le format de l’image est invalide.");

function requiredMoney(message: string, allowZero = false) {
  return z
    .string()
    .trim()
    .regex(/^\d+(?:[.,]\d{1,2})?$/, message)
    .transform((value) => Math.round(Number(value.replace(",", ".")) * 100))
    .refine((value) => (allowZero ? value >= 0 : value > 0), message);
}

function optionalMoney(message: string, allowZero = false) {
  return z
    .string()
    .trim()
    .transform((value) => (value === "" ? undefined : value))
    .pipe(requiredMoney(message, allowZero).optional());
}

function requiredInteger(message: string, maximum = 1_000_000) {
  return z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .transform(Number)
    .refine((value) => value <= maximum, message);
}

const optionalWeight = z.preprocess(
  (value) =>
    value === undefined || (typeof value === "string" && value.trim() === "")
      ? undefined
      : value,
  z
    .string()
    .trim()
    .regex(/^\d+$/, "Le poids doit être un nombre entier positif.")
    .transform(Number)
    .refine(
      (value) => value > 0 && value <= 1_000_000,
      "Le poids doit être un nombre entier positif.",
    )
    .optional(),
);

export const productFormSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    name: z
      .string()
      .trim()
      .min(2, "Le nom du produit est obligatoire.")
      .max(180, "Le nom du produit ne doit pas dépasser 180 caractères."),
    slug: z
      .string()
      .trim()
      .max(200, "Le slug ne doit pas dépasser 200 caractères.")
      .optional(),
    sku: z
      .string()
      .trim()
      .min(2, "Le SKU est obligatoire.")
      .max(80, "Le SKU ne doit pas dépasser 80 caractères.")
      .transform((value) => value.toUpperCase()),
    barcode: z
      .string()
      .trim()
      .max(80, "Le code-barres ne doit pas dépasser 80 caractères.")
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, "La description doit contenir au moins 10 caractères."),
    shortDescription: z
      .string()
      .trim()
      .max(300, "La description courte ne doit pas dépasser 300 caractères.")
      .optional(),
    categoryIds: z
      .array(z.string().trim().min(1))
      .min(1, "Veuillez sélectionner une catégorie.")
      .max(30, "Vous ne pouvez pas sélectionner plus de 30 catégories."),
    regularPrice: requiredMoney("Le prix normal doit être valide."),
    salePrice: optionalMoney("Le prix promotionnel doit être valide."),
    purchaseCost: optionalMoney("Le coût d’achat doit être valide.", true),
    stockQuantity: requiredInteger(
      "Le stock doit être un entier positif ou nul.",
    ),
    lowStockThreshold: requiredInteger(
      "Le seuil de stock doit être un entier positif ou nul.",
    ),
    weightGrams: optionalWeight,
    status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"], {
      error: "Le statut du produit est invalide.",
    }),
    isFeatured: z.boolean(),
    imageUrls: z
      .array(storedImageUrl)
      .max(12, "Vous ne pouvez pas ajouter plus de 12 images."),
    variants: z.array(
      z.object({
        name: z
          .string()
          .trim()
          .min(1, "Le nom de la variante est obligatoire."),
        sku: z
          .string()
          .trim()
          .min(2, "Le SKU de la variante est obligatoire.")
          .transform((value) => value.toUpperCase()),
        stockQuantity: z
          .number()
          .int("Le stock de la variante doit être un entier.")
          .min(0, "Le stock de la variante ne peut pas être négatif."),
        regularPrice: z
          .number()
          .int()
          .positive("Le prix de la variante doit être valide.")
          .optional(),
        options: z.record(z.string(), z.string()),
      }),
    ),
  })
  .superRefine((value, context) => {
    if (
      value.salePrice !== undefined &&
      value.salePrice >= value.regularPrice
    ) {
      context.addIssue({
        code: "custom",
        path: ["salePrice"],
        message: "Le prix promotionnel doit être inférieur au prix normal.",
      });
    }

    const variantSkus = new Set<string>();
    for (const variant of value.variants) {
      if (variantSkus.has(variant.sku)) {
        context.addIssue({
          code: "custom",
          path: ["variants"],
          message: `Le SKU de variante ${variant.sku} est utilisé plusieurs fois.`,
        });
      }
      variantSkus.add(variant.sku);
    }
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
        stockQuantity: /^\d+$/.test(stock) ? Number(stock) : Number.NaN,
        regularPrice: price
          ? /^\d+(?:[.,]\d{1,2})?$/.test(price)
            ? Math.round(Number(price.replace(",", ".")) * 100)
            : Number.NaN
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
