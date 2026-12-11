import { randomUUID } from "node:crypto";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createManualOrderAction } from "@/features/orders/actions";
import { formatMoney } from "@/lib/utils";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export default async function NewOrderPage() {
  await requirePermission(PERMISSIONS.ORDERS_WRITE);
  const [products, zones] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE", variants: { none: {} } },
      orderBy: { name: "asc" },
    }),
    db.shippingZone.findMany({
      where: { isActive: true },
      orderBy: { city: "asc" },
    }),
  ]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Commandes</p>
        <h1 className="font-display text-3xl font-extrabold">
          Nouvelle commande manuelle
        </h1>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Client, livraison et article</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={createManualOrderAction}
            className="grid gap-4 sm:grid-cols-2"
          >
            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <Input name="fullName" placeholder="Nom complet" required />
            <Input name="phone" placeholder="06XXXXXXXX" required />
            <Select name="city" required>
              <option value="">Ville…</option>
              {zones.map((zone) => (
                <option key={zone.id} value={zone.city}>
                  {zone.city} · {formatMoney(zone.deliveryFeeAmount)}
                </option>
              ))}
            </Select>
            <Input
              name="quantity"
              type="number"
              min="1"
              max="99"
              defaultValue="1"
              required
            />
            <Select name="productId" required className="sm:col-span-2">
              <option value="">Produit sans variante…</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {product.sku} ·{" "}
                  {formatMoney(product.salePrice ?? product.regularPrice)} ·
                  stock {product.stockQuantity}
                </option>
              ))}
            </Select>
            <Textarea
              name="address"
              placeholder="Adresse complète"
              required
              className="sm:col-span-2"
            />
            <Textarea
              name="notes"
              placeholder="Notes client facultatives"
              className="sm:col-span-2"
            />
            <Button className="sm:col-span-2">Créer la commande</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
