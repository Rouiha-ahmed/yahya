import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { db } from "@/server/db";
import { requirePermission } from "@/server/auth/guards";
import { PERMISSIONS } from "@/server/auth/permissions";
import { ALLOWED_ORDER_TRANSITIONS } from "@/features/orders/status-machine";
import {
  updateOrderStatusAction,
  updatePaymentStatusAction,
  editOrderDetailsAction,
} from "@/features/orders/actions";
import { formatCasablancaDate, formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission(PERMISSIONS.ORDERS_READ);
  const { id } = await params;
  const order = await db.order.findUnique({
    where: { id },
    include: {
      items: true,
      statusHistory: {
        orderBy: { createdAt: "desc" },
        include: { changedBy: { select: { name: true } } },
      },
      deliveryProvider: true,
    },
  });
  if (!order) notFound();
  const whatsapp = `https://wa.me/${order.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Bonjour ${order.customerName}, concernant votre commande ${order.reference}…`)}`;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-sm">
            {formatCasablancaDate(order.createdAt)}
          </p>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="font-display text-3xl font-extrabold">
              {order.reference}
            </h1>
            <Badge>{order.status}</Badge>
          </div>
        </div>
        <a
          href={whatsapp}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "outline" })}
        >
          <MessageCircle className="size-4" /> WhatsApp
        </a>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="bg-card overflow-hidden rounded-2xl border">
            <div className="border-b p-5">
              <h2 className="font-semibold">Articles</h2>
            </div>
            <div className="divide-y">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between gap-4 p-5 text-sm"
                >
                  <div>
                    <p className="font-semibold">{item.productNameSnapshot}</p>
                    <p className="text-muted-foreground text-xs">
                      {item.variantNameSnapshot ?? item.skuSnapshot} ·{" "}
                      {item.quantity} × {formatMoney(item.unitPriceAmount)}
                    </p>
                  </div>
                  <p className="font-semibold">
                    {formatMoney(item.lineTotalAmount)}
                  </p>
                </div>
              ))}
            </div>
            <dl className="bg-muted/30 space-y-2 border-t p-5 text-sm">
              <div className="flex justify-between">
                <dt>Sous-total</dt>
                <dd>{formatMoney(order.subtotalAmount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Livraison</dt>
                <dd>{formatMoney(order.shippingFeeAmount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Réduction</dt>
                <dd>-{formatMoney(order.discountAmount)}</dd>
              </div>
              <div className="flex justify-between border-t pt-3 text-lg font-bold">
                <dt>Total</dt>
                <dd>{formatMoney(order.totalAmount)}</dd>
              </div>
            </dl>
          </div>
          <div className="bg-card rounded-2xl border p-5">
            <h2 className="font-semibold">Historique</h2>
            <div className="mt-5 space-y-5">
              {order.statusHistory.map((history) => (
                <div
                  key={history.id}
                  className="border-primary/30 relative border-l-2 pl-4"
                >
                  <p className="text-sm font-semibold">
                    {history.fromStatus ? `${history.fromStatus} → ` : ""}
                    {history.toStatus}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {formatCasablancaDate(history.createdAt)} ·{" "}
                    {history.changedBy?.name ?? "Système"}
                  </p>
                  {history.note && (
                    <p className="mt-1 text-xs">{history.note}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        <aside className="space-y-5">
          <div className="bg-card rounded-2xl border p-5">
            <h2 className="font-semibold">Client et livraison</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Nom</dt>
                <dd className="font-medium">{order.customerName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Téléphone</dt>
                <dd>{order.phone}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Ville</dt>
                <dd>{order.city}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Adresse</dt>
                <dd>{order.deliveryAddress}</dd>
              </div>
              {order.customerNotes && (
                <div>
                  <dt className="text-muted-foreground">Notes</dt>
                  <dd>{order.customerNotes}</dd>
                </div>
              )}
            </dl>
          </div>
          <details className="bg-card rounded-2xl border p-5">
            <summary className="cursor-pointer font-semibold">
              Modifier les coordonnées
            </summary>
            <form action={editOrderDetailsAction} className="mt-4 space-y-3">
              <input type="hidden" name="orderId" value={order.id} />
              <Input
                name="customerName"
                defaultValue={order.customerName}
                required
              />
              <Input name="phone" defaultValue={order.phone} required />
              <Input name="city" defaultValue={order.city} required />
              <Textarea
                name="deliveryAddress"
                defaultValue={order.deliveryAddress}
                required
              />
              <Textarea
                name="internalNotes"
                defaultValue={order.internalNotes ?? ""}
                placeholder="Notes internes"
              />
              <Button variant="outline" className="w-full">
                Enregistrer les coordonnées
              </Button>
            </form>
          </details>
          <div className="bg-card rounded-2xl border p-5">
            <h2 className="font-semibold">Changer le statut</h2>
            {ALLOWED_ORDER_TRANSITIONS[order.status].length ? (
              <form action={updateOrderStatusAction} className="mt-4 space-y-3">
                <input type="hidden" name="orderId" value={order.id} />
                <Select name="status" required>
                  <option value="">Choisir…</option>
                  {ALLOWED_ORDER_TRANSITIONS[order.status].map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </Select>
                <input
                  name="note"
                  placeholder="Note interne facultative"
                  className="bg-background h-10 w-full rounded-xl border px-3 text-sm"
                />
                <Button className="w-full">Mettre à jour</Button>
              </form>
            ) : (
              <p className="text-muted-foreground mt-3 text-sm">
                Aucune transition disponible.
              </p>
            )}
          </div>
          <div className="bg-card rounded-2xl border p-5">
            <h2 className="font-semibold">Paiement</h2>
            <form action={updatePaymentStatusAction} className="mt-4 space-y-3">
              <input type="hidden" name="orderId" value={order.id} />
              <Select name="paymentStatus" defaultValue={order.paymentStatus}>
                <option>UNPAID</option>
                <option>PAID</option>
                <option>REFUNDED</option>
              </Select>
              <Button variant="outline" className="w-full">
                Enregistrer
              </Button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
