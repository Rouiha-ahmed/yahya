import {
  ShippingZonesManager,
  type ShippingZoneRow,
} from "@/components/admin/shipping-zones-manager";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";

export default async function ShippingPage() {
  await requirePermission(PERMISSIONS.SHIPPING_MANAGE);
  const zones = await db.shippingZone.findMany({
    orderBy: [{ archivedAt: "asc" }, { city: "asc" }],
  });
  const rows: ShippingZoneRow[] = zones.map((zone) => ({
    id: zone.id,
    city: zone.city,
    cityAr: zone.cityAr,
    deliveryFeeAmount: zone.deliveryFeeAmount,
    freeShippingThreshold: zone.freeShippingThreshold,
    estimatedMinDays: zone.estimatedMinDays,
    estimatedMaxDays: zone.estimatedMaxDays,
    isActive: zone.isActive,
    archivedAt: zone.archivedAt?.toISOString() ?? null,
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Opérations</p>
        <h1 className="font-display text-3xl font-extrabold">Livraison</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Gérez les villes, les tarifs et les délais affichés au checkout.
        </p>
      </div>
      <ShippingZonesManager zones={rows} />
    </div>
  );
}
