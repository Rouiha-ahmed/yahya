import { authorizeApi } from "@/server/auth/api-guard";
import { PERMISSIONS } from "@/server/auth/permissions";
import { db } from "@/server/db";
import { csvRow } from "@/lib/csv";

export async function GET(request: Request) {
  if (!(await authorizeApi(PERMISSIONS.ORDERS_READ)))
    return new Response("Unauthorized", { status: 401 });
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const rawStatus = url.searchParams.get("status") ?? "";
  const status = [
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "RETURNED",
  ].includes(rawStatus)
    ? (rawStatus as
        | "PENDING"
        | "CONFIRMED"
        | "PROCESSING"
        | "SHIPPED"
        | "DELIVERED"
        | "CANCELLED"
        | "RETURNED")
    : undefined;
  const city = url.searchParams.get("city") ?? "";
  const orders = await db.order.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(city ? { city } : {}),
      ...(q
        ? {
            OR: [
              { reference: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { phone: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });
  const rows = [
    csvRow([
      "Reference",
      "Date",
      "Client",
      "Telephone",
      "Ville",
      "Produits",
      "Sous-total",
      "Livraison",
      "Remise",
      "Total",
      "Statut",
      "Paiement",
    ]),
    ...orders.map((order) =>
      csvRow([
        order.reference,
        order.createdAt.toISOString(),
        order.customerName,
        order.phone,
        order.city,
        order.items
          .map((item) => `${item.quantity}x ${item.productNameSnapshot}`)
          .join("; "),
        order.subtotalAmount,
        order.shippingFeeAmount,
        order.discountAmount,
        order.totalAmount,
        order.status,
        order.paymentStatus,
      ]),
    ),
  ];
  return new Response(`\uFEFF${rows.join("\n")}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="commandes-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
