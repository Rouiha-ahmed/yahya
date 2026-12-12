import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  categoryFindMany: vi.fn(),
  productFindMany: vi.fn(),
  productImageFindMany: vi.fn(),
  productVariantFindFirst: vi.fn(),
}));

vi.mock("@/server/auth/guards", () => ({
  requirePermission: mocks.requirePermission,
}));

vi.mock("@/server/db", () => ({
  db: {
    category: { findMany: mocks.categoryFindMany },
    product: { findMany: mocks.productFindMany },
    productImage: { findMany: mocks.productImageFindMany },
    productVariant: { findFirst: mocks.productVariantFindFirst },
  },
}));

import { saveProductAction } from "@/features/products/actions";

function productFormData() {
  const formData = new FormData();
  formData.set("name", "Coffret test");
  formData.set("sku", "TEST-001");
  formData.set("description", "Description suffisamment longue.");
  formData.append("categoryIds", "category-child");
  formData.set("regularPrice", "199.00");
  formData.set("salePrice", "");
  formData.set("purchaseCost", "");
  formData.set("stockQuantity", "0");
  formData.set("lowStockThreshold", "5");
  formData.set("weightGrams", "");
  formData.set("status", "DRAFT");
  formData.set("variants", "");
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin-id" });
});

describe("product server action validation", () => {
  it("returns field errors and every submitted value without touching the database", async () => {
    const formData = productFormData();
    formData.set("description", "Court");
    formData.set(
      "imageUrls",
      "/api/media/products-1797110506623-d6794737-bd93-420f-8606-5fb3e86734e3.png",
    );

    const state = await saveProductAction({}, formData);

    expect(state.fieldErrors?.description).toEqual([
      "La description doit contenir au moins 10 caractères.",
    ]);
    expect(state.values).toMatchObject({
      name: "Coffret test",
      description: "Court",
      categoryIds: ["category-child"],
      regularPrice: "199.00",
      stockQuantity: "0",
      status: "DRAFT",
      imageUrls: [
        "/api/media/products-1797110506623-d6794737-bd93-420f-8606-5fb3e86734e3.png",
      ],
    });
    expect(mocks.productFindMany).not.toHaveBeenCalled();
  });

  it("returns a category field error when no category is selected", async () => {
    const formData = productFormData();
    formData.delete("categoryIds");

    const state = await saveProductAction({}, formData);

    expect(state.fieldErrors?.categoryIds).toEqual([
      "Veuillez sélectionner une catégorie.",
    ]);
    expect(state.values?.name).toBe("Coffret test");
  });

  it("reports a duplicate SKU on the SKU field", async () => {
    const selectedCategory = {
      id: "category-child",
      parentId: null,
      isActive: true,
    };
    mocks.categoryFindMany
      .mockResolvedValueOnce([selectedCategory])
      .mockResolvedValueOnce([selectedCategory]);
    mocks.productFindMany.mockResolvedValue([
      { sku: "TEST-001", slug: "another-product", barcode: null },
    ]);

    const state = await saveProductAction({}, productFormData());

    expect(state.fieldErrors?.sku).toEqual(["Ce SKU est déjà utilisé."]);
    expect(state.values?.sku).toBe("TEST-001");
  });
});
