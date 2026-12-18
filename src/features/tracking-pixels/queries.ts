import { db } from "@/server/db";

export async function getActiveTrackingPixels() {
  return db.trackingPixel.findMany({
    where: { isActive: true },
    select: { platform: true, pixelId: true },
    orderBy: { createdAt: "asc" },
  });
}
