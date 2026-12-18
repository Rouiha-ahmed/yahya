import { describe, expect, it, vi } from "vitest";
import { syncStockAlert } from "@/features/inventory/service";
import {
  inventoryAdjustmentSchema,
  inventoryDelta,
  stockThresholdSchema,
} from "@/validators/inventory";

describe("inventory validation", () => {
  const valid = {
    productId: "product-1",
    kind: "ENTRY",
    quantity: "5",
    reason: "Réception fournisseur",
    idempotencyKey: "f53cfe33-54f7-4b82-b1bb-c56db18d6728",
  };

  it("parses integer form values and optional variant/reference fields", () => {
    const result = inventoryAdjustmentSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.quantity).toBe(5);
      expect(result.data.variantId).toBeUndefined();
      expect(result.data.reference).toBeUndefined();
    }
  });

  it("rejects zero and negative quantities outside explicit corrections", () => {
    expect(
      inventoryAdjustmentSchema.safeParse({ ...valid, quantity: 0 }).success,
    ).toBe(false);
    expect(
      inventoryAdjustmentSchema.safeParse({
        ...valid,
        kind: "DAMAGE",
        quantity: -2,
      }).success,
    ).toBe(false);
    expect(
      inventoryAdjustmentSchema.safeParse({
        ...valid,
        kind: "ADJUSTMENT",
        quantity: -2,
      }).success,
    ).toBe(true);
  });

  it("maps movement types to signed stock deltas", () => {
    expect(inventoryDelta("ENTRY", 4)).toBe(4);
    expect(inventoryDelta("RETURN", 4)).toBe(4);
    expect(inventoryDelta("EXIT", 4)).toBe(-4);
    expect(inventoryDelta("DAMAGE", 4)).toBe(-4);
    expect(inventoryDelta("ADJUSTMENT", -4)).toBe(-4);
  });

  it("accepts a zero low-stock threshold but rejects negative values", () => {
    expect(
      stockThresholdSchema.safeParse({ productId: "p", threshold: 0 }).success,
    ).toBe(true);
    expect(
      stockThresholdSchema.safeParse({ productId: "p", threshold: -1 }).success,
    ).toBe(false);
  });
});

describe("low-stock notification deduplication", () => {
  it("upserts one deterministic warning key for a low-stock target", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const upsert = vi.fn().mockResolvedValue({});
    const tx = { notification: { updateMany, upsert } };

    await syncStockAlert(tx as never, {
      productId: "product-1",
      variantId: "variant-1",
      name: "Produit — Rouge",
      sku: "SKU-RED",
      stock: 2,
      threshold: 5,
    });

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { dedupeKey: "inventory:product-1:variant-1:low" },
      }),
    );
  });

  it("closes stale warnings and creates no alert above the threshold", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const upsert = vi.fn();
    const tx = { notification: { updateMany, upsert } };

    await syncStockAlert(tx as never, {
      productId: "product-1",
      name: "Produit",
      sku: "SKU",
      stock: 9,
      threshold: 5,
    });

    expect(updateMany).toHaveBeenCalledOnce();
    expect(upsert).not.toHaveBeenCalled();
  });
});
