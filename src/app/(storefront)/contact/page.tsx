import { db } from "@/server/db";

export default async function ContactPage() {
  const settings = await db.storeSettings.findUnique({
    where: { key: "default" },
  });
  return (
    <section className="mx-auto max-w-2xl px-4 py-20">
      <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">
        Nous joindre
      </p>
      <h1 className="font-display mt-3 text-4xl font-extrabold">Contact</h1>
      <div className="bg-card mt-8 space-y-4 rounded-2xl border p-6 text-sm">
        {settings?.contactEmail && (
          <p>
            <span className="text-muted-foreground">E-mail : </span>
            <a
              className="text-primary font-semibold"
              href={`mailto:${settings.contactEmail}`}
            >
              {settings.contactEmail}
            </a>
          </p>
        )}
        {settings?.contactPhone && (
          <p>
            <span className="text-muted-foreground">Téléphone : </span>
            <a
              className="text-primary font-semibold"
              href={`tel:${settings.contactPhone}`}
            >
              {settings.contactPhone}
            </a>
          </p>
        )}
        {settings?.whatsappNumber && (
          <p>
            <span className="text-muted-foreground">WhatsApp : </span>
            <a
              className="text-primary font-semibold"
              href={`https://wa.me/${settings.whatsappNumber.replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
            >
              Ouvrir la conversation
            </a>
          </p>
        )}
        {!settings?.contactEmail && !settings?.contactPhone && (
          <p className="text-muted-foreground">
            Les coordonnées seront bientôt publiées.
          </p>
        )}
      </div>
    </section>
  );
}
