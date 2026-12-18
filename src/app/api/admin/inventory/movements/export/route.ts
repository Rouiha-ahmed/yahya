import { csvRow } from "@/lib/csv";
import { authorizeApi } from "@/server/auth/api-guard";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export async function GET() {
  if (!(await authorizeApi(PERMISSIONS.INVENTORY_READ))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const movements = await db.inventoryMovement.findMany({
    include: {
      product: { select: { name: true, sku: true } },
      variant: { select: { name: true, sku: true } },
      createdBy: { select: { name: true } },
      order: { select: { reference: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const rows = [
    csvRow([
      "Date",
      "Produit",
      "Variante",
      "SKU",
      "Type",
      "Avant",
      "Variation",
      "Après",
      "Motif",
      "Référence",
      "Auteur",
    ]),
    ...movements.map((movement) =>
      csvRow([
        movement.createdAt.toISOString(),
        movement.product.name,
        movement.variant?.name,
        movement.variant?.sku ?? movement.product.sku,
        movement.type,
        movement.quantityBefore,
        movement.quantity,
        movement.quantityAfter,
        movement.reason,
        movement.order?.reference ?? movement.reference,
        movement.createdBy?.name ?? "Système",
      ]),
    ),
  ];
  return new Response(`\uFEFF${rows.join("\n")}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=mouvements-inventaire.csv",
    },
  });
}
