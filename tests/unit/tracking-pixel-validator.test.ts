import { describe, expect, it } from "vitest";
import { validateTrackingPixels } from "@/validators/tracking-pixel";

describe("tracking pixel validation", () => {
  it("accepts Meta IDs and normalizes TikTok IDs", () => {
    expect(
      validateTrackingPixels("FACEBOOK", [
        { pixelId: "123456789012345", isActive: true },
      ]),
    ).toMatchObject({ success: true });
    expect(
      validateTrackingPixels("TIKTOK", [
        { pixelId: " cabcdefghijk12345678 ", isActive: false },
      ]),
    ).toEqual({
      success: true,
      data: [{ pixelId: "CABCDEFGHIJK12345678", isActive: false }],
    });
  });

  it("rejects malformed and duplicate IDs for a platform", () => {
    expect(
      validateTrackingPixels("FACEBOOK", [
        { pixelId: "not-script-safe", isActive: true },
      ]),
    ).toMatchObject({ success: false });
    expect(
      validateTrackingPixels("TIKTOK", [
        { pixelId: "CABCDEFGHIJK12345678", isActive: true },
        { pixelId: "cabcdefghijk12345678", isActive: false },
      ]),
    ).toMatchObject({
      success: false,
      error: "Chaque identifiant ne peut être ajouté qu’une seule fois.",
    });
  });
});
