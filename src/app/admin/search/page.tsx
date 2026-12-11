import Link from "next/link";
import { db } from "@/server/db";
import { requireAdmin } from "@/server/auth/guards";
import { formatMoney } from "@/lib/utils";

export default async function AdminSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireAdmin();
  const q = (await searchParams).q?.trim() ?? "";
  const [orders, products, customers] = q
    ? await Promise.all([
        db.order.findMany({
          where: {
            OR: [
              { reference: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { phone: { contains: q } },
            ],
          },
          take: 8,
          orderBy: { createdAt: "desc" },
        }),
        db.product.findMany({
          where: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { sku: { contains: q, mode: "insensitive" } },
            ],
          },
          take: 8,
        }),
        db.customer.findMany({
          where: {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { phone: { contains: q } },
            ],
          },
          take: 8,
        }),
      ])
    : [[], [], []];
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Recherche globale</p>
        <h1 className="font-display text-3xl font-extrabold">
          Résultats pour « {q} »
        </h1>
      </div>
      {!q ? (
        <p className="bg-card text-muted-foreground rounded-2xl border p-10 text-center text-sm">
          Saisissez un terme dans la barre de recherche.
        </p>
      ) : (
        <div className="grid gap-6 xl:grid-cols-3">
          <section className="bg-card rounded-2xl border">
            <h2 className="border-b p-5 font-semibold">
              Commandes ({orders.length})
            </h2>
            <div className="divide-y">
              {orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/admin/orders/${order.id}`}
                  className="hover:bg-muted/40 block p-4"
                >
                  <p className="font-semibold">{order.reference}</p>
                  <p className="text-muted-foreground text-xs">
                    {order.customerName} · {formatMoney(order.totalAmount)}
                  </p>
                </Link>
              ))}
            </div>
          </section>
          <section className="bg-card rounded-2xl border">
            <h2 className="border-b p-5 font-semibold">
              Produits ({products.length})
            </h2>
            <div className="divide-y">
              {products.map((product) => (
                <Link
                  key={product.id}
                  href={`/admin/products/${product.id}`}
                  className="hover:bg-muted/40 block p-4"
                >
                  <p className="font-semibold">{product.name}</p>
                  <p className="text-muted-foreground text-xs">{product.sku}</p>
                </Link>
              ))}
            </div>
          </section>
          <section className="bg-card rounded-2xl border">
            <h2 className="border-b p-5 font-semibold">
              Clients ({customers.length})
            </h2>
            <div className="divide-y">
              {customers.map((customer) => (
                <Link
                  key={customer.id}
                  href={`/admin/customers/${customer.id}`}
                  className="hover:bg-muted/40 block p-4"
                >
                  <p className="font-semibold">{customer.fullName}</p>
                  <p className="text-muted-foreground text-xs">
                    {customer.phone}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
