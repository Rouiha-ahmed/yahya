import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  transaction: vi.fn(),
  findMany: vi.fn(),
  deleteMany: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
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

import { saveTrackingPixelsAction } from "@/features/tracking-pixels/actions";
import { PERMISSIONS } from "@/server/auth/permissions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin-id" });
  mocks.transaction.mockImplementation(async (callback) =>
    callback({
      trackingPixel: {
        findMany: mocks.findMany,
        deleteMany: mocks.deleteMany,
        update: mocks.update,
        create: mocks.create,
      },
      auditLog: { create: mocks.auditCreate },
    }),
  );
  mocks.findMany
    .mockResolvedValueOnce([{ id: "pixel-existing" }])
    .mockResolvedValueOnce([
      {
        id: "pixel-existing",
        pixelId: "123456789012346",
        isActive: false,
      },
      { id: "pixel-new", pixelId: "123456789012347", isActive: true },
    ]);
});

describe("tracking pixel settings action", () => {
  it("requires settings permission and atomically updates a platform", async () => {
    const formData = new FormData();
    formData.set("platform", "FACEBOOK");
    formData.set(
      "pixels",
      JSON.stringify([
        {
          id: "pixel-existing",
          pixelId: "123456789012346",
          isActive: false,
        },
        { pixelId: "123456789012347", isActive: true },
      ]),
    );

    const result = await saveTrackingPixelsAction({}, formData);

    expect(mocks.requirePermission).toHaveBeenCalledWith(
      PERMISSIONS.SETTINGS_MANAGE,
    );
    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: {
        platform: "FACEBOOK",
        id: { notIn: ["pixel-existing"] },
      },
    });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "pixel-existing" },
      data: { pixelId: "123456789012346", isActive: false },
    });
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        platform: "FACEBOOK",
        pixelId: "123456789012347",
        isActive: true,
      },
    });
    expect(mocks.auditCreate).toHaveBeenCalled();
    expect(result).toMatchObject({ success: "Configuration enregistrée." });
  });

  it("rejects duplicate IDs before opening a transaction", async () => {
    const formData = new FormData();
    formData.set("platform", "TIKTOK");
    formData.set(
      "pixels",
      JSON.stringify([
        { pixelId: "CABCDEFGHIJK12345678", isActive: true },
        { pixelId: "cabcdefghijk12345678", isActive: true },
      ]),
    );

    const result = await saveTrackingPixelsAction({}, formData);

    expect(result.error).toContain("une seule fois");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
