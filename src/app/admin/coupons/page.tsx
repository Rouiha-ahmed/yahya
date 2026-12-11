import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import {
  createCouponAction,
  toggleCouponAction,
} from "@/features/coupons/actions";
import { formatCasablancaDate, formatMoney } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default async function CouponsPage() {
  await requirePermission(PERMISSIONS.COUPONS_MANAGE);
  const coupons = await db.coupon.findMany({
    include: { _count: { select: { usages: true } } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Promotions</p>
        <h1 className="font-display text-3xl font-extrabold">Coupons</h1>
      </div>
      <form
        action={createCouponAction}
        className="bg-card grid gap-3 rounded-2xl border p-5 md:grid-cols-3 xl:grid-cols-7"
      >
        <Input name="code" placeholder="CODE" required />
        <Select name="type">
          <option value="PERCENTAGE">Pourcentage</option>
          <option value="FIXED_AMOUNT">Montant MAD</option>
          <option value="FREE_SHIPPING">Livraison gratuite</option>
        </Select>
        <Input
          name="value"
          type="number"
          step="0.01"
          min="0"
          placeholder="Valeur"
          required
        />
        <Input
          name="minimum"
          type="number"
          step="0.01"
          min="0"
          placeholder="Minimum MAD"
        />
        <Input name="usageLimit" type="number" min="1" placeholder="Limite" />
        <Input name="expiresAt" type="date" aria-label="Expiration" />
        <Button>Créer</Button>
      </form>
      <div className="bg-card overflow-hidden rounded-2xl border">
        <div className="divide-y">
          {coupons.map((coupon) => (
            <div
              key={coupon.id}
              className="flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-mono font-bold">{coupon.code}</p>
                  <Badge
                    className={
                      coupon.isActive ? "bg-primary/10 text-primary" : ""
                    }
                  >
                    {coupon.isActive ? "Actif" : "Inactif"}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-1 text-sm">
                  {coupon.type === "PERCENTAGE"
                    ? `${coupon.value} %`
                    : coupon.type === "FIXED_AMOUNT"
                      ? formatMoney(coupon.value)
                      : "Livraison gratuite"}{" "}
                  · {coupon._count.usages} utilisation(s)
                  {coupon.expiresAt
                    ? ` · expire ${formatCasablancaDate(coupon.expiresAt)}`
                    : ""}
                </p>
              </div>
              <form action={toggleCouponAction}>
                <input type="hidden" name="id" value={coupon.id} />
                <Button variant="outline" size="sm">
                  {coupon.isActive ? "Désactiver" : "Activer"}
                </Button>
              </form>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
