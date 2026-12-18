import { TrackingPixelsForm } from "@/components/admin/tracking-pixels-form";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export default async function AnalyticsPixelsPage() {
  await requirePermission(PERMISSIONS.SETTINGS_MANAGE);
  const pixels = await db.trackingPixel.findMany({
    select: { id: true, platform: true, pixelId: true, isActive: true },
    orderBy: { createdAt: "asc" },
  });
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Configuration</p>
        <h1 className="font-display text-3xl font-extrabold">
          Analytiques et Pixels
        </h1>
        <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
          Gérez les identifiants Meta et TikTok chargés sur la boutique après le
          consentement marketing des visiteurs.
        </p>
      </div>
      <TrackingPixelsForm
        facebook={pixels.filter((pixel) => pixel.platform === "FACEBOOK")}
        tiktok={pixels.filter((pixel) => pixel.platform === "TIKTOK")}
      />
    </div>
  );
}
