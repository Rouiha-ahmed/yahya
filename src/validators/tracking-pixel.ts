import { z } from "zod";

export const pixelPlatformSchema = z.enum(["FACEBOOK", "TIKTOK"]);

const storedPixelSchema = z.object({
  id: z.string().trim().min(1).optional(),
  pixelId: z.string().trim().min(1, "L’identifiant du pixel est obligatoire."),
  isActive: z.boolean(),
});

export type PixelPlatformValue = z.infer<typeof pixelPlatformSchema>;
export type TrackingPixelInput = z.infer<typeof storedPixelSchema>;

export function normalizePixelId(
  platform: PixelPlatformValue,
  pixelId: string,
) {
  const value = pixelId.trim();
  return platform === "TIKTOK" ? value.toUpperCase() : value;
}

export function isValidPixelId(platform: PixelPlatformValue, pixelId: string) {
  const value = normalizePixelId(platform, pixelId);
  return platform === "FACEBOOK"
    ? /^\d{5,25}$/.test(value)
    : /^[A-Z0-9]{10,40}$/.test(value);
}

export const trackingPixelListSchema = z
  .array(storedPixelSchema)
  .max(10, "Vous pouvez configurer jusqu’à 10 pixels par plateforme.");

export function validateTrackingPixels(
  platform: PixelPlatformValue,
  pixels: TrackingPixelInput[],
) {
  const normalized = pixels.map((pixel) => ({
    ...pixel,
    pixelId: normalizePixelId(platform, pixel.pixelId),
  }));
  const invalid = normalized.find(
    (pixel) => !isValidPixelId(platform, pixel.pixelId),
  );
  if (invalid) {
    return {
      success: false as const,
      error:
        platform === "FACEBOOK"
          ? "Un identifiant Meta est invalide. Utilisez uniquement 5 à 25 chiffres."
          : "Un identifiant TikTok est invalide. Utilisez 10 à 40 lettres majuscules ou chiffres.",
    };
  }
  const ids = normalized.map((pixel) => pixel.pixelId);
  if (new Set(ids).size !== ids.length) {
    return {
      success: false as const,
      error: "Chaque identifiant ne peut être ajouté qu’une seule fois.",
    };
  }
  return { success: true as const, data: normalized };
}
