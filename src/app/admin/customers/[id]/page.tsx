import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { formatCasablancaDate, formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { saveCustomerNotesAction } from "@/features/admin/actions";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission(PERMISSIONS.CUSTOMERS_READ);
  const { id } = await params;
  const customer = await db.customer.findUnique({
    where: { id },
    include: { orders: { orderBy: { createdAt: "desc" } }, addresses: true },
  });
  if (!customer) notFound();
  const delivered = customer.orders.filter(
    (order) => order.status === "DELIVERED",
  );
  return (
    <div className="space-y-6">
      <div>
        <p className="text-primary text-sm font-medium">Client</p>
        <h1 className="font-display text-3xl font-extrabold">
          {customer.fullName}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          {customer.phone}
          {customer.email ? ` · ${customer.email}` : ""}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="bg-card rounded-2xl border p-5">
          <p className="text-muted-foreground text-sm">Commandes</p>
          <p className="mt-2 text-2xl font-bold">{customer.orders.length}</p>
        </div>
        <div className="bg-card rounded-2xl border p-5">
          <p className="text-muted-foreground text-sm">Livrées</p>
          <p className="mt-2 text-2xl font-bold">{delivered.length}</p>
        </div>
        <div className="bg-card rounded-2xl border p-5">
          <p className="text-muted-foreground text-sm">Dépenses livrées</p>
          <p className="mt-2 text-2xl font-bold">
            {formatMoney(
              delivered.reduce((sum, order) => sum + order.totalAmount, 0),
            )}
          </p>
        </div>
      </div>
      <div className="bg-card rounded-2xl border p-5">
        <h2 className="font-semibold">Notes internes</h2>
        <form action={saveCustomerNotesAction} className="mt-4 space-y-3">
          <input type="hidden" name="customerId" value={customer.id} />
          <Textarea
            name="notes"
            defaultValue={customer.notes ?? ""}
            placeholder="Préférences, instructions ou contexte utile…"
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="isSuspicious"
              defaultChecked={customer.isSuspicious}
            />
            Marquer ce client comme suspect
          </label>
          <Button>Enregistrer les notes</Button>
        </form>
      </div>
      <div className="bg-card overflow-hidden rounded-2xl border">
        <div className="border-b p-5">
          <h2 className="font-semibold">Historique des commandes</h2>
        </div>
        {customer.orders.length ? (
          <div className="divide-y">
            {customer.orders.map((order) => (
              <Link
                key={order.id}
                href={`/admin/orders/${order.id}`}
                className="hover:bg-muted/40 flex items-center justify-between gap-4 p-5"
              >
                <div>
                  <p className="font-semibold">{order.reference}</p>
                  <p className="text-muted-foreground text-xs">
                    {formatCasablancaDate(order.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">
                    {formatMoney(order.totalAmount)}
                  </p>
                  <Badge className="mt-1">{order.status}</Badge>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground p-10 text-center text-sm">
            Aucune commande.
          </p>
        )}
      </div>
    </div>
  );
}
