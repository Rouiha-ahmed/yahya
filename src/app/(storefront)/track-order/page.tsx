import { TrackOrderForm } from "@/components/storefront/track-order-form";

export default function TrackOrderPage() {
  return (
    <section className="mx-auto max-w-xl px-4 py-20">
      <p className="text-primary text-center text-xs font-bold tracking-[0.2em] uppercase">
        Service client
      </p>
      <h1 className="font-display mt-3 text-center text-4xl font-extrabold">
        Suivre ma commande
      </h1>
      <p className="text-muted-foreground mt-3 text-center text-sm">
        Saisissez la référence et le téléphone associés à la commande.
      </p>
      <div className="mt-8">
        <TrackOrderForm />
      </div>
    </section>
  );
}
