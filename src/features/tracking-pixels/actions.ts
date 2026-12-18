"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";
import {
  pixelPlatformSchema,
  trackingPixelListSchema,
  validateTrackingPixels,
} from "@/validators/tracking-pixel";

export type TrackingPixelValue = {
  id: string;
  pixelId: string;
  isActive: boolean;
};

export type TrackingPixelState = {
  platform?: "FACEBOOK" | "TIKTOK";
  error?: string;
  success?: string;
  pixels?: TrackingPixelValue[];
};

export async function saveTrackingPixelsAction(
  _state: TrackingPixelState,
  formData: FormData,
): Promise<TrackingPixelState> {
  const actor = await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const platform = pixelPlatformSchema.safeParse(formData.get("platform"));
  if (!platform.success) return { error: "Plateforme de suivi invalide." };

  let rawPixels: unknown;
  try {
    rawPixels = JSON.parse(String(formData.get("pixels") ?? "[]"));
  } catch {
    return { platform: platform.data, error: "Configuration invalide." };
  }
  const parsed = trackingPixelListSchema.safeParse(rawPixels);
  if (!parsed.success) {
    return {
      platform: platform.data,
      error:
        parsed.error.issues[0]?.message ?? "Vérifiez les identifiants saisis.",
    };
  }
  const validated = validateTrackingPixels(platform.data, parsed.data);
  if (!validated.success) {
    return { platform: platform.data, error: validated.error };
  }

  try {
    const pixels = await db.$transaction(async (tx) => {
      const current = await tx.trackingPixel.findMany({
        where: { platform: platform.data },
        select: { id: true },
      });
      const currentIds = new Set(current.map((pixel) => pixel.id));
      const submittedIds = validated.data.flatMap((pixel) =>
        pixel.id ? [pixel.id] : [],
      );
      if (submittedIds.some((id) => !currentIds.has(id))) {
        throw new Error("PIXEL_OWNERSHIP_MISMATCH");
      }

      await tx.trackingPixel.deleteMany({
        where: {
          platform: platform.data,
          ...(submittedIds.length ? { id: { notIn: submittedIds } } : {}),
        },
      });
      for (const pixel of validated.data) {
        if (pixel.id) {
          await tx.trackingPixel.update({
            where: { id: pixel.id },
            data: { pixelId: pixel.pixelId, isActive: pixel.isActive },
          });
        } else {
          await tx.trackingPixel.create({
            data: {
              platform: platform.data,
              pixelId: pixel.pixelId,
              isActive: pixel.isActive,
            },
          });
        }
      }
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "tracking-pixels.updated",
          resourceType: "TrackingPixel",
          metadata: {
            platform: platform.data,
            configuredCount: validated.data.length,
            activeCount: validated.data.filter((pixel) => pixel.isActive)
              .length,
          },
        },
      });
      return tx.trackingPixel.findMany({
        where: { platform: platform.data },
        select: { id: true, pixelId: true, isActive: true },
        orderBy: { createdAt: "asc" },
      });
    });
    revalidatePath("/", "layout");
    revalidatePath("/admin/settings/analytics-pixels");
    return {
      platform: platform.data,
      pixels,
      success: "Configuration enregistrée.",
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        platform: platform.data,
        error: "Cet identifiant est déjà configuré pour cette plateforme.",
      };
    }
    return {
      platform: platform.data,
      error:
        error instanceof Error && error.message === "PIXEL_OWNERSHIP_MISMATCH"
          ? "La configuration a changé. Rechargez la page puis réessayez."
          : "Impossible d’enregistrer la configuration.",
    };
  }
}
