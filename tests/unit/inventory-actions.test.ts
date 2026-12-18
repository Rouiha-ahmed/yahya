import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  transaction: vi.fn(),
  movementFindUnique: vi.fn(),
  movementCreate: vi.fn(),
  productFindUnique: vi.fn(),
  productUpdateMany: vi.fn(),
  variantUpdateMany: vi.fn(),
  notificationUpdateMany: vi.fn(),
  notificationUpsert: vi.fn(),
  auditCreate: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/server/auth/guards", () => ({
  requirePermission: mocks.requirePermission,
}));
vi.mock("@/server/db", () => ({
  db: { $transaction: mocks.transaction },
}));

import { adjustInventoryAction } from "@/features/inventory/actions";
import { PERMISSIONS } from "@/server/auth/permissions";

const tx = {
  inventoryMovement: {
    findUnique: mocks.movementFindUnique,
    create: mocks.movementCreate,
  },
  product: {
    findUnique: mocks.productFindUnique,
    updateMany: mocks.productUpdateMany,
  },
  productVariant: { updateMany: mocks.variantUpdateMany },
  notification: {
    updateMany: mocks.notificationUpdateMany,
    upsert: mocks.notificationUpsert,
  },
  auditLog: { create: mocks.auditCreate },
};

function adjustment(quantity = "3") {
  const formData = new FormData();
  formData.set("productId", "product-1");
  formData.set("kind", "ENTRY");
  formData.set("quantity", quantity);
  formData.set("reason", "Réception fournisseur");
  formData.set("idempotencyKey", "f53cfe33-54f7-4b82-b1bb-c56db18d6728");
  return formData;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin-1" });
  mocks.transaction.mockImplementation(async (callback) => callback(tx));
  mocks.movementFindUnique.mockResolvedValue(null);
  mocks.productFindUnique.mockResolvedValue({
    id: "product-1",
    name: "Produit",
    sku: "SKU",
    stockQuantity: 7,
    lowStockThreshold: 5,
    purchaseCost: 1200,
    variants: [],
  });
  mocks.productUpdateMany.mockResolvedValue({ count: 1 });
  mocks.movementCreate.mockResolvedValue({ id: "movement-1" });
  mocks.notificationUpdateMany.mockResolvedValue({ count: 0 });
  mocks.auditCreate.mockResolvedValue({});
});

describe("inventory adjustment action", () => {
  it("authorizes and writes stock plus its before/after ledger atomically", async () => {
    const result = await adjustInventoryAction(adjustment());

    expect(mocks.requirePermission).toHaveBeenCalledWith(
      PERMISSIONS.INVENTORY_WRITE,
    );
    expect(mocks.productUpdateMany).toHaveBeenCalledWith({
      where: { id: "product-1", stockQuantity: 7 },
      data: { stockQuantity: 10 },
    });
    expect(mocks.movementCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        quantity: 3,
        quantityBefore: 7,
        quantityAfter: 10,
        idempotencyKey: "f53cfe33-54f7-4b82-b1bb-c56db18d6728",
      }),
    });
    expect(result.success).toContain("ajusté");
  });

  it("returns the previous result without changing stock on a repeated key", async () => {
    mocks.movementFindUnique.mockResolvedValue({ id: "movement-1" });

    const result = await adjustInventoryAction(adjustment());

    expect(result.duplicate).toBe(true);
    expect(mocks.productFindUnique).not.toHaveBeenCalled();
    expect(mocks.productUpdateMany).not.toHaveBeenCalled();
  });

  it("rolls back before writing a movement when stock would become negative", async () => {
    mocks.productFindUnique.mockResolvedValue({
      id: "product-1",
      name: "Produit",
      sku: "SKU",
      stockQuantity: 1,
      lowStockThreshold: 5,
      purchaseCost: null,
      variants: [],
    });
    const formData = adjustment("5");
    formData.set("kind", "EXIT");

    const result = await adjustInventoryAction(formData);

    expect(result.error).toContain("négatif");
    expect(mocks.productUpdateMany).not.toHaveBeenCalled();
    expect(mocks.movementCreate).not.toHaveBeenCalled();
  });
});
