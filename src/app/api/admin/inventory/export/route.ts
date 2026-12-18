import { csvRow } from "@/lib/csv";
import { authorizeApi } from "@/server/auth/api-guard";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export async function GET() {
  if (!(await authorizeApi(PERMISSIONS.INVENTORY_READ))) {
    return new Response("Unauthorized", { status: 401 });
  }
  const products = await db.product.findMany({
    where: { status: { not: "ARCHIVED" } },
    include: { category: true, variants: { where: { isActive: true } } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  const rows = [
    csvRow([
      "Produit",
      "Variante",
      "SKU",
      "Catégorie",
      "Stock",
      "Seuil",
      "Statut",
      "Coût unitaire",
    ]),
    ...products.flatMap((product) => {
      const stockRows = product.variants.length ? product.variants : [null];
      return stockRows.map((variant) => {
        const stock = variant?.stockQuantity ?? product.stockQuantity;
        const threshold =
          variant?.lowStockThreshold ?? product.lowStockThreshold;
        return csvRow([
          product.name,
          variant?.name,
          variant?.sku ?? product.sku,
          product.category?.name,
          stock,
          threshold,
          stock === 0 ? "RUPTURE" : stock <= threshold ? "FAIBLE" : "EN_STOCK",
          variant?.purchaseCost ?? product.purchaseCost,
        ]);
      });
    }),
  ];
  return new Response(`\uFEFF${rows.join("\n")}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=inventaire.csv",
    },
  });
}
