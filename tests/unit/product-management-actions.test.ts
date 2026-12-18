import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  transaction: vi.fn(),
  productFindMany: vi.fn(),
  productUpdate: vi.fn(),
  productDelete: vi.fn(),
  auditCreate: vi.fn(),
  revalidatePath: vi.fn(),
  deleteMedia: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/server/auth/guards", () => ({
  requirePermission: mocks.requirePermission,
}));
vi.mock("@/server/media/cleanup", () => ({
  deleteMediaIfUnreferenced: mocks.deleteMedia,
}));
vi.mock("@/server/db", () => ({
  db: { $transaction: mocks.transaction },
}));

import {
  deleteProductsAction,
  saveProductOrderAction,
} from "@/features/products/management-actions";
import { PERMISSIONS } from "@/server/auth/permissions";

const transactionClient = {
  product: {
    findMany: mocks.productFindMany,
    update: mocks.productUpdate,
    delete: mocks.productDelete,
  },
  auditLog: { create: mocks.auditCreate },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin-id" });
  mocks.transaction.mockImplementation(async (callback) =>
    callback(transactionClient),
  );
  mocks.productUpdate.mockResolvedValue({});
  mocks.productDelete.mockResolvedValue({});
  mocks.auditCreate.mockResolvedValue({});
  mocks.deleteMedia.mockResolvedValue({ deleted: true, referenced: false });
});

describe("product management actions", () => {
  it("authorizes and saves one complete, collision-free global order", async () => {
    mocks.productFindMany.mockResolvedValue([
      { id: "product-a" },
      { id: "product-b" },
      { id: "product-c" },
    ]);

    const result = await saveProductOrderAction([
      "product-c",
      "product-a",
      "product-b",
    ]);

    expect(mocks.requirePermission).toHaveBeenCalledWith(
      PERMISSIONS.PRODUCTS_WRITE,
    );
    expect(mocks.productUpdate).toHaveBeenCalledTimes(6);
    expect(mocks.productUpdate).toHaveBeenNthCalledWith(1, {
      where: { id: "product-c" },
      data: { sortOrder: -2_000_000_000 },
    });
    expect(mocks.productUpdate).toHaveBeenNthCalledWith(4, {
      where: { id: "product-c" },
      data: { sortOrder: 0 },
    });
    expect(result).toMatchObject({
      success: "Ordre des produits enregistré.",
      productIds: ["product-c", "product-a", "product-b"],
    });
  });

  it("rejects an incomplete order before changing any position", async () => {
    mocks.productFindMany.mockResolvedValue([
      { id: "product-a" },
      { id: "product-b" },
    ]);

    const result = await saveProductOrderAction(["product-a"]);

    expect(result.error).toContain("liste des produits a changé");
    expect(mocks.productUpdate).not.toHaveBeenCalled();
  });

  it("archives historical products and permanently deletes only safe products", async () => {
    mocks.productFindMany
      .mockResolvedValueOnce([
        {
          id: "historical",
          name: "Historique",
          images: [],
          variants: [],
          _count: {
            orderItems: 1,
            inventoryMovements: 0,
            reservations: 0,
            reviews: 0,
          },
        },
        {
          id: "safe",
          name: "Sans historique",
          images: [{ url: "/api/media/safe.webp" }],
          variants: [],
          _count: {
            orderItems: 0,
            inventoryMovements: 0,
            reservations: 0,
            reviews: 0,
          },
        },
      ])
      .mockResolvedValueOnce([{ id: "historical" }]);

    const result = await deleteProductsAction(["historical", "safe"]);

    expect(mocks.productUpdate).toHaveBeenCalledWith({
      where: { id: "historical" },
      data: { status: "ARCHIVED" },
    });
    expect(mocks.productDelete).toHaveBeenCalledWith({
      where: { id: "safe" },
    });
    expect(mocks.deleteMedia).toHaveBeenCalledWith("/api/media/safe.webp");
    expect(result).toMatchObject({ archivedCount: 1, deletedCount: 1 });
  });
});
