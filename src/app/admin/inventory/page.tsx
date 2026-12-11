import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { adjustInventoryAction } from "@/features/inventory/actions";
import { formatCasablancaDate } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export default async function InventoryPage() {
  await requirePermission(PERMISSIONS.INVENTORY_READ);
  const [products, movements] = await Promise.all([
    db.product.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: {
        id: true,
        name: true,
        sku: true,
        stockQuantity: true,
        variants: {
          where: { isActive: true },
          select: { id: true, name: true, sku: true, stockQuantity: true },
        },
      },
      orderBy: { name: "asc" },
    }),
    db.inventoryMovement.findMany({
      include: {
        product: { select: { name: true, sku: true } },
        variant: { select: { name: true, sku: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Catalogue</p>
        <h1 className="font-display text-3xl font-extrabold">Inventaire</h1>
      </div>
      <form
        action={adjustInventoryAction}
        className="bg-card grid gap-3 rounded-2xl border p-5 md:grid-cols-[1fr_160px_1fr_auto]"
      >
        <Select name="productId" required>
          <option value="">Choisir un produit</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name} · {product.sku} · stock {product.stockQuantity}
            </option>
          ))}
        </Select>
        <Input name="quantity" type="number" placeholder="+10 ou -2" required />
        <Input name="reason" placeholder="Motif de l’ajustement" required />
        <Button>Ajuster</Button>
      </form>
      <div className="bg-card overflow-hidden rounded-2xl border">
        <div className="border-b p-5">
          <h2 className="font-semibold">Mouvements récents</h2>
        </div>
        {movements.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-muted-foreground text-xs">
                <tr>
                  <th className="p-4">Produit</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Quantité</th>
                  <th className="p-4">Motif</th>
                  <th className="p-4">Date</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id} className="border-t">
                    <td className="p-4">
                      <p className="font-semibold">{movement.product.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {movement.variant?.sku ?? movement.product.sku}
                      </p>
                    </td>
                    <td className="p-4">{movement.type}</td>
                    <td
                      className={`p-4 font-bold ${movement.quantity > 0 ? "text-primary" : "text-destructive"}`}
                    >
                      {movement.quantity > 0 ? "+" : ""}
                      {movement.quantity}
                    </td>
                    <td className="text-muted-foreground p-4">
                      {movement.reason ?? "—"}
                    </td>
                    <td className="text-muted-foreground p-4 text-xs">
                      {formatCasablancaDate(movement.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-muted-foreground p-10 text-center text-sm">
            Aucun mouvement.
          </p>
        )}
      </div>
    </div>
  );
}
