import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  transaction: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
  orderCount: vi.fn(),
  auditCreate: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/server/auth/guards", () => ({
  requirePermission: mocks.requirePermission,
}));
vi.mock("@/server/db", () => ({
  db: {
    shippingZone: {
      findUnique: mocks.findUnique,
      findFirst: mocks.findFirst,
    },
    $transaction: mocks.transaction,
  },
}));

import {
  deleteShippingZoneAction,
  saveShippingZoneAction,
} from "@/features/shipping/actions";
import { PERMISSIONS } from "@/server/auth/permissions";
import { shippingZoneSchema } from "@/validators/shipping";

const transactionClient = {
  shippingZone: {
    findUnique: mocks.findUnique,
    update: mocks.update,
    create: mocks.create,
    delete: mocks.remove,
  },
  order: { count: mocks.orderCount },
  auditLog: { create: mocks.auditCreate },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin-id" });
  mocks.transaction.mockImplementation(async (callback) =>
    callback(transactionClient),
  );
  mocks.findFirst.mockResolvedValue(null);
  mocks.auditCreate.mockResolvedValue({});
});

describe("shipping management", () => {
  it("accepts an empty free-shipping threshold and rejects inverted delays", () => {
    expect(
      shippingZoneSchema.safeParse({
        city: "Rabat",
        cityAr: "",
        fee: "35",
        freeThreshold: "",
        minDays: "1",
        maxDays: "3",
        isActive: true,
      }).success,
    ).toBe(true);
    const invalid = shippingZoneSchema.safeParse({
      city: "Rabat",
      cityAr: "",
      fee: "35",
      freeThreshold: "",
      minDays: "4",
      maxDays: "2",
      isActive: true,
    });
    expect(invalid.success).toBe(false);
    if (!invalid.success)
      expect(invalid.error.flatten().fieldErrors.maxDays?.[0]).toContain(
        "supérieur ou égal",
      );
  });

  it("updates a city by immutable record id instead of creating a duplicate", async () => {
    mocks.findUnique.mockResolvedValue({
      id: "zone-1",
      code: "rabat",
      city: "Rabat",
      archivedAt: null,
    });
    mocks.update.mockResolvedValue({
      id: "zone-1",
      city: "Rabat-Salé",
      isActive: true,
      deliveryFeeAmount: 4_000,
    });
    const formData = new FormData();
    formData.set("id", "zone-1");
    formData.set("city", "Rabat-Salé");
    formData.set("fee", "40");
    formData.set("freeThreshold", "");
    formData.set("minDays", "1");
    formData.set("maxDays", "2");
    formData.set("isActive", "on");

    const result = await saveShippingZoneAction(formData);

    expect(mocks.requirePermission).toHaveBeenCalledWith(
      PERMISSIONS.SHIPPING_MANAGE,
    );
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "zone-1" } }),
    );
    expect(mocks.create).not.toHaveBeenCalled();
    expect(result.success).toContain("mise à jour");
  });

  it("archives a city instead of deleting it when historical orders exist", async () => {
    mocks.findUnique.mockResolvedValue({
      id: "zone-1",
      code: "rabat",
      city: "Rabat",
      archivedAt: null,
    });
    mocks.orderCount.mockResolvedValue(2);
    mocks.update.mockResolvedValue({});
    const formData = new FormData();
    formData.set("id", "zone-1");

    const result = await deleteShippingZoneAction(formData);

    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "zone-1" },
      data: { isActive: false, archivedAt: expect.any(Date) },
    });
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(result).toMatchObject({ archived: true });
  });
});
