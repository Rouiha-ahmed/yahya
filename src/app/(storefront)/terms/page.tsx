import { db } from "@/server/db";

export default async function TermsPage() {
  const settings = await db.storeSettings.findUnique({
    where: { key: "default" },
  });
  const policies = (settings?.policies ?? {}) as Record<string, string>;
  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="font-display text-4xl font-extrabold">
        Conditions générales
      </h1>
      <div className="text-muted-foreground mt-8 text-sm leading-7 whitespace-pre-wrap">
        {policies.terms ||
          "Les conditions générales seront publiées par l’administrateur de la boutique."}
      </div>
    </section>
  );
}
