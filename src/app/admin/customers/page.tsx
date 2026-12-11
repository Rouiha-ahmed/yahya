import Link from "next/link";
import { Download, Search } from "lucide-react";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { formatCasablancaDate, formatMoney } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requirePermission(PERMISSIONS.CUSTOMERS_READ);
  const { q = "" } = await searchParams;
  const customers = await db.customer.findMany({
    where: q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {},
    include: {
      orders: { select: { status: true, totalAmount: true, createdAt: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">Relations</p>
          <h1 className="font-display text-3xl font-extrabold">Clients</h1>
        </div>
        <Link
          href="/api/admin/customers/export"
          className={buttonVariants({ variant: "outline" })}
        >
          <Download className="size-4" /> Export CSV
        </Link>
      </div>
      <form className="bg-card flex gap-3 rounded-2xl border p-4">
        <label className="relative flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Nom, téléphone ou e-mail"
            className="bg-background h-11 w-full rounded-xl border pr-3 pl-10 text-sm"
          />
        </label>
        <Button>Rechercher</Button>
      </form>
      <div className="bg-card overflow-hidden rounded-2xl border">
        {customers.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/60 text-muted-foreground text-xs">
                <tr>
                  <th className="p-4">Client</th>
                  <th className="p-4">Commandes</th>
                  <th className="p-4">Livrées</th>
                  <th className="p-4">Dépenses livrées</th>
                  <th className="p-4">Dernière commande</th>
                  <th className="p-4"></th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => {
                  const delivered = customer.orders.filter(
                    (order) => order.status === "DELIVERED",
                  );
                  const latest = customer.orders.toSorted(
                    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
                  )[0];
                  return (
                    <tr key={customer.id} className="border-t">
                      <td className="p-4">
                        <p className="font-semibold">{customer.fullName}</p>
                        <p className="text-muted-foreground text-xs">
                          {customer.phone}
                        </p>
                      </td>
                      <td className="p-4">{customer.orders.length}</td>
                      <td className="p-4">{delivered.length}</td>
                      <td className="p-4 font-semibold">
                        {formatMoney(
                          delivered.reduce(
                            (sum, order) => sum + order.totalAmount,
                            0,
                          ),
                        )}
                      </td>
                      <td className="text-muted-foreground p-4 text-xs">
                        {latest ? formatCasablancaDate(latest.createdAt) : "—"}
                      </td>
                      <td className="p-4 text-right">
                        <Link
                          href={`/admin/customers/${customer.id}`}
                          className="text-primary font-semibold"
                        >
                          Voir
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-muted-foreground p-12 text-center text-sm">
            Aucun client.
          </div>
        )}
      </div>
    </div>
  );
}
