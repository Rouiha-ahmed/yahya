import { db } from "@/server/db";

export default async function ShippingReturnsPage() {
  const settings = await db.storeSettings.findUnique({
    where: { key: "default" },
  });
  const policies = (settings?.policies ?? {}) as Record<string, string>;
  const zones = await db.shippingZone.findMany({
    where: { isActive: true },
    orderBy: { city: "asc" },
  });
  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-display text-4xl font-extrabold">
        Livraison et retours
      </h1>
      <div className="text-muted-foreground mt-8 text-sm leading-7 whitespace-pre-wrap">
        {policies.shippingReturns ||
          "Les modalités détaillées seront publiées par l’administrateur."}
      </div>
      <h2 className="font-display mt-10 text-2xl font-bold">
        Villes desservies
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {zones.map((zone) => (
          <div key={zone.id} className="bg-card rounded-xl border p-4 text-sm">
            <p className="font-semibold">{zone.city}</p>
            <p className="text-muted-foreground mt-1">
              {zone.estimatedMinDays}–{zone.estimatedMaxDays} jours
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
