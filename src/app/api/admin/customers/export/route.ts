import { authorizeApi } from "@/server/auth/api-guard";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { csvRow } from "@/lib/csv";

export async function GET() {
  if (!(await authorizeApi(PERMISSIONS.CUSTOMERS_READ)))
    return new Response("Unauthorized", { status: 401 });
  const customers = await db.customer.findMany({
    include: {
      orders: { select: { status: true, totalAmount: true, createdAt: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const rows = [
    csvRow([
      "Nom",
      "Telephone",
      "Email",
      "Commandes",
      "Livrees",
      "Depenses livrees",
      "Derniere commande",
    ]),
    ...customers.map((customer) => {
      const delivered = customer.orders.filter(
        (order) => order.status === "DELIVERED",
      );
      const latest = customer.orders.toSorted(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      )[0];
      return csvRow([
        customer.fullName,
        customer.phone,
        customer.email,
        customer.orders.length,
        delivered.length,
        delivered.reduce((sum, order) => sum + order.totalAmount, 0),
        latest?.createdAt.toISOString(),
      ]);
    }),
  ];
  return new Response(`\uFEFF${rows.join("\n")}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=clients.csv",
    },
  });
}
