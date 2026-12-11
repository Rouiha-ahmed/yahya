import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock3,
  PackageSearch,
  RotateCcw,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { DashboardCharts } from "@/components/admin/dashboard-charts";
import { formatCasablancaDate, formatMoney } from "@/lib/utils";
import {
  getDashboardData,
  type DashboardRange,
} from "@/features/analytics/queries";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  await requirePermission(PERMISSIONS.DASHBOARD_READ);
  const rawRange = (await searchParams).range;
  const range: DashboardRange =
    rawRange && ["today", "7d", "30d", "month", "all"].includes(rawRange)
      ? (rawRange as DashboardRange)
      : "30d";
  const data = await getDashboardData(range);
  const cards = [
    {
      label: "Commandes",
      value: String(data.totalOrders),
      detail: `${data.ordersToday} aujourd’hui`,
      icon: ShoppingCart,
    },
    {
      label: "En attente",
      value: String(data.counts.PENDING ?? 0),
      detail: "À confirmer",
      icon: Clock3,
    },
    {
      label: "Livrées",
      value: String(data.counts.DELIVERED ?? 0),
      detail: `${data.deliveryRate.toFixed(1)} % de livraison`,
      icon: CheckCircle2,
    },
    {
      label: "CA commandé",
      value: formatMoney(data.orderedRevenue),
      detail: `Panier moyen ${formatMoney(data.averageOrderValue)}`,
      icon: Banknote,
    },
    {
      label: "CA collecté",
      value: formatMoney(data.collectedRevenue),
      detail: `Livré ${formatMoney(data.deliveredRevenue)}`,
      icon: TrendingUp,
    },
    {
      label: "Profit estimé",
      value: formatMoney(data.estimatedProfit),
      detail: `${data.confirmationRate.toFixed(1)} % confirmées`,
      icon: PackageSearch,
    },
    {
      label: "Annulées",
      value: String(data.counts.CANCELLED ?? 0),
      detail: "Commandes annulées",
      icon: AlertTriangle,
    },
    {
      label: "Retournées",
      value: String(data.counts.RETURNED ?? 0),
      detail: `${data.returnRate.toFixed(1)} % de retour`,
      icon: RotateCcw,
    },
  ];
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary text-sm font-medium">Vue d’ensemble</p>
          <h1 className="font-display mt-1 text-3xl font-extrabold tracking-tight">
            Tableau de bord
          </h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Indicateurs calculés depuis PostgreSQL.
          </p>
        </div>
        <form className="flex gap-2">
          <Select name="range" defaultValue={range}>
            <option value="today">Aujourd’hui</option>
            <option value="7d">7 derniers jours</option>
            <option value="30d">30 derniers jours</option>
            <option value="month">Ce mois</option>
            <option value="all">Toute la période</option>
          </Select>
          <Button>Appliquer</Button>
        </form>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, detail, icon: Icon }) => (
          <Card key={label} className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-muted-foreground text-sm">{label}</p>
                <p className="font-display mt-2 text-2xl font-extrabold tracking-tight">
                  {value}
                </p>
                <p className="text-muted-foreground mt-2 text-xs">{detail}</p>
              </div>
              <div className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-xl">
                <Icon className="size-5" />
              </div>
            </div>
          </Card>
        ))}
      </div>
      <Card className="p-5">
        <h2 className="mb-5 font-semibold">Ventes et commandes</h2>
        <DashboardCharts data={data.chart} />
      </Card>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="border-b p-5">
            <h2 className="font-semibold">Commandes récentes</h2>
          </div>
          {data.recentOrders.length ? (
            <div className="divide-y">
              {data.recentOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/admin/orders/${order.id}`}
                  className="hover:bg-muted/40 flex items-center justify-between gap-3 p-4"
                >
                  <div>
                    <p className="text-sm font-semibold">{order.reference}</p>
                    <p className="text-muted-foreground text-xs">
                      {order.customerName} ·{" "}
                      {formatCasablancaDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">
                      {formatMoney(order.totalAmount)}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {order.status}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground p-10 text-center text-sm">
              Aucune commande.
            </p>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">Meilleures ventes</h2>
          {data.topProducts.length ? (
            <div className="mt-4 space-y-4">
              {data.topProducts.map((product) => (
                <div
                  key={product.productNameSnapshot}
                  className="flex justify-between gap-3 text-sm"
                >
                  <span>{product.productNameSnapshot}</span>
                  <span className="font-semibold">
                    {product._sum.quantity ?? 0} unités
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground mt-8 text-center text-sm">
              Aucune vente.
            </p>
          )}
          <h2 className="mt-8 border-t pt-5 font-semibold">Stock faible</h2>
          {data.lowStock.length ? (
            <div className="mt-4 space-y-3">
              {data.lowStock.map((product) => (
                <Link
                  href={`/admin/products/${product.id}`}
                  key={product.id}
                  className="flex justify-between text-sm"
                >
                  <span>{product.name}</span>
                  <span className="font-semibold text-amber-600">
                    {product.stockQuantity}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground mt-4 text-sm">Aucune alerte.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
