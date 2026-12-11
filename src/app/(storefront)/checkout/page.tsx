import { CheckoutForm } from "@/components/storefront/checkout-form";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const cities = await db.shippingZone.findMany({
    where: { isActive: true },
    select: { code: true, city: true },
    orderBy: { city: "asc" },
  });
  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">
        Paiement à la livraison
      </p>
      <h1 className="font-display mt-2 text-4xl font-extrabold">
        Finaliser la commande
      </h1>
      <div className="mt-8">
        <CheckoutForm cities={cities} />
      </div>
    </section>
  );
}
