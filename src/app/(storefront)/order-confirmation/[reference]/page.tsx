import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { db } from "@/server/db";
import { formatMoney } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { PurchaseEvent } from "@/components/storefront/analytics-events";

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  const order = await db.order.findUnique({
    where: { reference },
    select: {
      reference: true,
      customerName: true,
      totalAmount: true,
      currency: true,
      city: true,
      status: true,
      items: {
        select: {
          productId: true,
          variantId: true,
          productNameSnapshot: true,
          quantity: true,
          unitPriceAmount: true,
          product: {
            select: { category: { select: { name: true } } },
          },
        },
      },
    },
  });
  if (!order) notFound();
  return (
    <section className="mx-auto max-w-2xl px-4 py-24 text-center">
      {order.status !== "CANCELLED" && order.status !== "RETURNED" && (
        <PurchaseEvent
          orderId={order.reference}
          event={{
            currency: order.currency,
            value: order.totalAmount / 100,
            items: order.items.map((item) => ({
              id: item.productId ?? item.variantId ?? item.productNameSnapshot,
              name: item.productNameSnapshot,
              category: item.product?.category?.name,
              quantity: item.quantity,
              unitPrice: item.unitPriceAmount / 100,
            })),
          }}
        />
      )}
      <CheckCircle2 className="text-primary mx-auto size-16" />
      <p className="text-primary mt-6 text-xs font-bold tracking-[0.2em] uppercase">
        Commande confirmée
      </p>
      <h1 className="font-display mt-3 text-4xl font-extrabold">
        Merci {order.customerName}
      </h1>
      <p className="text-muted-foreground mx-auto mt-4 max-w-lg text-sm leading-7">
        Votre commande{" "}
        <strong className="text-foreground">{order.reference}</strong> a été
        enregistrée. Notre équipe vous contactera pour confirmer la livraison à{" "}
        {order.city}.
      </p>
      <div className="bg-card mx-auto mt-7 max-w-sm rounded-2xl border p-5">
        <p className="text-muted-foreground text-sm">
          Total à payer à la livraison
        </p>
        <p className="font-display text-primary mt-2 text-3xl font-extrabold">
          {formatMoney(order.totalAmount)}
        </p>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/products" className={buttonVariants()}>
          Continuer mes achats
        </Link>
        <Link
          href="/track-order"
          className={buttonVariants({ variant: "outline" })}
        >
          Suivre la commande
        </Link>
      </div>
    </section>
  );
}
