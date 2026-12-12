import { describe, expect, it } from "vitest";
import {
  parseVariantLines,
  productFormSchema,
  slugify,
} from "@/validators/product";

function validProduct(overrides: Record<string, unknown> = {}) {
  return {
    name: "Coffret Glow",
    slug: undefined,
    sku: "glow-001",
    barcode: undefined,
    description: "Description complète du produit Glow.",
    shortDescription: undefined,
    categoryIds: ["nested-category-id"],
    regularPrice: "199.90",
    salePrice: "",
    purchaseCost: "",
    stockQuantity: "0",
    lowStockThreshold: "5",
    weightGrams: undefined,
    status: "DRAFT",
    isFeatured: false,
    imageUrls: [],
    variants: [],
    ...overrides,
  };
}

describe("product form validation", () => {
  it("accepts a draft without images, empty optional fields, and zero stock", () => {
    const result = productFormSchema.safeParse(validProduct());

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toMatchObject({
      sku: "GLOW-001",
      regularPrice: 19_990,
      salePrice: undefined,
      purchaseCost: undefined,
      stockQuantity: 0,
      status: "DRAFT",
      imageUrls: [],
    });
  });

  it("accepts new persistent media URLs, multiple images, and legacy paths", () => {
    const imageUrls = [
      "/api/media/products-1797110506623-d6794737-bd93-420f-8606-5fb3e86734e3.png",
      "/api/media/products-1797110506624-44444444-4444-4444-8444-444444444444.webp",
      "/uploads/products/1797100953760-7aeb4629-f755-45ad-b37e-960b97daac90.jpg",
    ];

    const result = productFormSchema.safeParse(validProduct({ imageUrls }));

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.imageUrls).toEqual(imageUrls);
  });

  it("converts MAD prices and accepts a lower promotional price", () => {
    const result = productFormSchema.safeParse(
      validProduct({
        regularPrice: "250,00",
        salePrice: "199.95",
        purchaseCost: "100",
        status: "ACTIVE",
      }),
    );

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.regularPrice).toBe(25_000);
    expect(result.data.salePrice).toBe(19_995);
    expect(result.data.purchaseCost).toBe(10_000);
    expect(result.data.categoryIds).toEqual(["nested-category-id"]);
    expect(result.data.status).toBe("ACTIVE");
  });

  it("accepts an explicitly zero purchase cost", () => {
    const result = productFormSchema.safeParse(
      validProduct({ purchaseCost: "0" }),
    );

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.purchaseCost).toBe(0);
  });

  it("generates a normalized slug when the explicit slug is empty", () => {
    expect(slugify("Crème Glow Élégante")).toBe("creme-glow-elegante");
  });

  it("returns specific French errors for invalid fields", () => {
    const result = productFormSchema.safeParse(
      validProduct({
        name: "",
        categoryIds: [],
        regularPrice: "MAD 100",
        salePrice: "300",
        imageUrls: ["/api/media/../../secret.png"],
      }),
    );

    expect(result.success).toBe(false);
    if (result.success) return;
    const errors = result.error.flatten().fieldErrors;
    expect(errors.name).toContain("Le nom du produit est obligatoire.");
    expect(errors.categoryIds).toContain(
      "Veuillez sélectionner une catégorie.",
    );
    expect(errors.regularPrice).toContain("Le prix normal doit être valide.");
    expect(errors.imageUrls).toContain("Le format de l’image est invalide.");
  });

  it("rejects a promotional price that is not lower than the normal price", () => {
    const result = productFormSchema.safeParse(
      validProduct({ regularPrice: "100", salePrice: "100" }),
    );

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.salePrice).toContain(
        "Le prix promotionnel doit être inférieur au prix normal.",
      );
    }
  });

  it("validates variant numbers and duplicate variant SKUs", () => {
    const variants = parseVariantLines(
      "Rouge|variant-1|0|199.00|Rouge|M\nBleu|variant-1|invalid|bad|Bleu|L",
    );
    const result = productFormSchema.safeParse(validProduct({ variants }));

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.flatten().fieldErrors.variants?.length,
      ).toBeGreaterThan(0);
    }
  });
});
