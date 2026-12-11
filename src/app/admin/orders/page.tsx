import Link from "next/link";
import { Download, Plus, Search } from "lucide-react";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { formatCasablancaDate, formatMoney } from "@/lib/utils";
import { Select } from "@/components/ui/select";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { bulkUpdateOrderStatusAction } from "@/features/orders/actions";

const PAGE_SIZE = 20;

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission(PERMISSIONS.ORDERS_READ);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const status =
    typeof params.status === "string" &&
    [
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
      "RETURNED",
    ].includes(params.status)
      ? (params.status as
          | "PENDING"
          | "CONFIRMED"
          | "PROCESSING"
          | "SHIPPED"
          | "DELIVERED"
          | "CANCELLED"
          | "RETURNED")
      : undefined;
  const city = typeof params.city === "string" ? params.city : "";
  const from = typeof params.from === "string" ? params.from : "";
  const to = typeof params.to === "string" ? params.to : "";
  const page = Math.max(1, Number(params.page) || 1);
  const where = {
    ...(status ? { status } : {}),
    ...(city ? { city } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
            ...(to ? { lte: new Date(`${to}T23:59:59.999`) } : {}),
          },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q, mode: "insensitive" as const } },
            { customerName: { contains: q, mode: "insensitive" as const } },
            { phone: { contains: q } },
          ],
        }
      : {}),
  };
  const [orders, total, cities] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { _count: { select: { items: true } } },
    }),
    db.order.count({ where }),
    db.order.findMany({
      distinct: ["city"],
      select: { city: true },
      orderBy: { city: "asc" },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const statusClass = (value: string) =>
    value === "DELIVERED"
      ? "bg-primary/10 text-primary"
      : value === "CANCELLED" || value === "RETURNED"
        ? "bg-destructive/10 text-destructive"
        : value === "PENDING"
          ? "bg-amber-100 text-amber-800"
          : "";
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">Opérations</p>
          <h1 className="font-display text-3xl font-extrabold">Commandes</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {total} commande{total === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/orders/new" className={buttonVariants()}>
            <Plus className="size-4" /> Commande manuelle
          </Link>
          <Link
            href={`/api/admin/orders/export?q=${encodeURIComponent(q)}&status=${status ?? ""}&city=${encodeURIComponent(city)}`}
            className={buttonVariants({ variant: "outline" })}
          >
            <Download className="size-4" /> Export CSV
          </Link>
        </div>
      </div>
      <form className="bg-card grid gap-3 rounded-2xl border p-4 lg:grid-cols-[1fr_170px_170px_150px_150px_auto]">
        <label className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Référence, client ou téléphone"
            className="bg-background h-11 w-full rounded-xl border pr-3 pl-10 text-sm"
          />
        </label>
        <Select name="status" defaultValue={status ?? ""}>
          <option value="">Tous les statuts</option>
          {[
            "PENDING",
            "CONFIRMED",
            "PROCESSING",
            "SHIPPED",
            "DELIVERED",
            "CANCELLED",
            "RETURNED",
          ].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </Select>
        <Select name="city" defaultValue={city}>
          <option value="">Toutes les villes</option>
          {cities.map((item) => (
            <option key={item.city}>{item.city}</option>
          ))}
        </Select>
        <input
          name="from"
          type="date"
          defaultValue={from}
          aria-label="Date de début"
          className="bg-background h-11 rounded-xl border px-3 text-sm"
        />
        <input
          name="to"
          type="date"
          defaultValue={to}
          aria-label="Date de fin"
          className="bg-background h-11 rounded-xl border px-3 text-sm"
        />
        <Button>Filtrer</Button>
      </form>
      <form
        action={bulkUpdateOrderStatusAction}
        className="bg-card overflow-hidden rounded-2xl border"
      >
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <Select name="status" required className="max-w-52">
            <option value="">Action groupée…</option>
            <option>CONFIRMED</option>
            <option>PROCESSING</option>
            <option>SHIPPED</option>
            <option>DELIVERED</option>
            <option>CANCELLED</option>
            <option>RETURNED</option>
          </Select>
          <Button variant="outline" size="sm">
            Appliquer à la sélection
          </Button>
          <p className="text-muted-foreground text-xs">
            Les transitions invalides restent bloquées par le serveur.
          </p>
        </div>
        {orders.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/60 text-muted-foreground text-xs">
                <tr>
                  <th className="p-4">
                    <span className="sr-only">Sélection</span>
                  </th>
                  <th className="p-4">Référence</th>
                  <th className="p-4">Client</th>
                  <th className="p-4">Ville</th>
                  <th className="p-4">Total</th>
                  <th className="p-4">Statut</th>
                  <th className="p-4">Date</th>
                  <th className="p-4"></th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id} className="border-t">
                    <td className="p-4">
                      <input
                        type="checkbox"
                        name="orderId"
                        value={order.id}
                        aria-label={`Sélectionner ${order.reference}`}
                      />
                    </td>
                    <td className="p-4 font-semibold">
                      {order.reference}
                      <p className="text-muted-foreground text-xs font-normal">
                        {order._count.items} article(s)
                      </p>
                    </td>
                    <td className="p-4">
                      {order.customerName}
                      <p className="text-muted-foreground text-xs">
                        {order.phone}
                      </p>
                    </td>
                    <td className="p-4">{order.city}</td>
                    <td className="p-4 font-semibold">
                      {formatMoney(order.totalAmount)}
                    </td>
                    <td className="p-4">
                      <Badge className={statusClass(order.status)}>
                        {order.status}
                      </Badge>
                    </td>
                    <td className="text-muted-foreground p-4 text-xs">
                      {formatCasablancaDate(order.createdAt)}
                    </td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="text-primary font-semibold"
                      >
                        Ouvrir
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-muted-foreground p-12 text-center text-sm">
            Aucune commande.
          </div>
        )}
      </form>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-sm">
          Page {page} sur {pages}
        </span>
        <div className="flex gap-2">
          <Link
            href={`/admin/orders?q=${encodeURIComponent(q)}&status=${status ?? ""}&city=${encodeURIComponent(city)}&from=${from}&to=${to}&page=${Math.max(1, page - 1)}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              page <= 1 && "pointer-events-none opacity-50",
            )}
          >
            Précédent
          </Link>
          <Link
            href={`/admin/orders?q=${encodeURIComponent(q)}&status=${status ?? ""}&city=${encodeURIComponent(city)}&from=${from}&to=${to}&page=${Math.min(pages, page + 1)}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              page >= pages && "pointer-events-none opacity-50",
            )}
          >
            Suivant
          </Link>
        </div>
      </div>
    </div>
  );
}
