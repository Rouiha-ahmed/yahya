import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import {
  saveShippingZoneAction,
  toggleShippingZoneAction,
} from "@/features/shipping/actions";
import { formatMoney } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function ShippingPage() {
  await requirePermission(PERMISSIONS.SHIPPING_MANAGE);
  const zones = await db.shippingZone.findMany({ orderBy: { city: "asc" } });
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Opérations</p>
        <h1 className="font-display text-3xl font-extrabold">Livraison</h1>
      </div>
      <form
        action={saveShippingZoneAction}
        className="bg-card grid gap-3 rounded-2xl border p-5 md:grid-cols-3 xl:grid-cols-7"
      >
        <Input name="city" placeholder="Ville" required />
        <Input name="cityAr" placeholder="Ville arabe" dir="rtl" />
        <Input
          name="fee"
          type="number"
          step="0.01"
          min="0"
          placeholder="Frais MAD"
          required
        />
        <Input
          name="freeThreshold"
          type="number"
          step="0.01"
          min="0"
          placeholder="Gratuit dès MAD"
        />
        <Input
          name="minDays"
          type="number"
          min="0"
          defaultValue="1"
          aria-label="Jours minimum"
        />
        <Input
          name="maxDays"
          type="number"
          min="0"
          defaultValue="3"
          aria-label="Jours maximum"
        />
        <Button>Ajouter / mettre à jour</Button>
      </form>
      <div className="bg-card overflow-hidden rounded-2xl border">
        <div className="divide-y">
          {zones.map((zone) => (
            <div
              key={zone.id}
              className="flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-semibold">{zone.city}</p>
                  <Badge
                    className={
                      zone.isActive ? "bg-primary/10 text-primary" : ""
                    }
                  >
                    {zone.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-1 text-sm">
                  {formatMoney(zone.deliveryFeeAmount)} ·{" "}
                  {zone.estimatedMinDays}–{zone.estimatedMaxDays} jours
                  {zone.freeShippingThreshold
                    ? ` · gratuit dès ${formatMoney(zone.freeShippingThreshold)}`
                    : ""}
                </p>
              </div>
              <form action={toggleShippingZoneAction}>
                <input type="hidden" name="id" value={zone.id} />
                <Button variant="outline" size="sm">
                  {zone.isActive ? "Désactiver" : "Activer"}
                </Button>
              </form>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
