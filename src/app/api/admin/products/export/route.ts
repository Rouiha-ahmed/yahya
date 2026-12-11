import { csvRow } from "@/lib/csv";
import { authorizeApi } from "@/server/auth/api-guard";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";

export async function GET() {
  if (!(await authorizeApi(PERMISSIONS.PRODUCTS_READ)))
    return new Response("Unauthorized", { status: 401 });
  const products = await db.product.findMany({
    include: {
      category: true,
      categories: { include: { category: true } },
      variants: true,
    },
    orderBy: { createdAt: "desc" },
  });
  const rows = [
    csvRow([
      "Nom",
      "SKU",
      "Categorie",
      "Prix",
      "Prix promo",
      "Cout",
      "Stock",
      "Statut",
      "Variantes",
      "Cree le",
    ]),
    ...products.map((product) =>
      csvRow([
        product.name,
        product.sku,
        product.categories.map((item) => item.category.name).join(" | "),
        product.regularPrice,
        product.salePrice,
        product.purchaseCost,
        product.stockQuantity,
        product.status,
        product.variants.length,
        product.createdAt.toISOString(),
      ]),
    ),
  ];
  return new Response(`\uFEFF${rows.join("\n")}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=produits.csv",
    },
  });
}
