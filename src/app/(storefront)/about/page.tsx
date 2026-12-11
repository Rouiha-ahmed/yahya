import { db } from "@/server/db";

export default async function AboutPage() {
  const settings = await db.storeSettings.findUnique({
    where: { key: "default" },
  });
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 text-center">
      <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">
        Notre histoire
      </p>
      <h1 className="font-display mt-3 text-5xl font-extrabold">
        {settings?.storeName ?? "Glow"}
      </h1>
      <p className="text-muted-foreground mx-auto mt-6 max-w-2xl text-base leading-8">
        Une boutique marocaine pensée autour d’une sélection utile, d’un service
        humain et d’une livraison fiable avec paiement à la réception.
      </p>
    </section>
  );
}
