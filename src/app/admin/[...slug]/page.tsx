import Link from "next/link";
import { notFound } from "next/navigation";
import { Construction } from "lucide-react";

const labels: Record<string, string> = {
  orders: "Commandes",
  products: "Produits",
  categories: "Catégories",
  inventory: "Inventaire",
  customers: "Clients",
  coupons: "Coupons",
  shipping: "Livraison",
  reviews: "Avis",
  analytics: "Analytique",
  "store-design": "Design boutique",
  users: "Utilisateurs et rôles",
  settings: "Paramètres",
  activity: "Journal d’activité",
  notifications: "Notifications",
};

export default async function PlannedModulePage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  if (slug[0] === "integrations") notFound();
  const label = labels[slug[0] ?? ""] ?? "Module";
  return (
    <div className="bg-card rounded-2xl border p-10 text-center">
      <Construction className="text-primary mx-auto size-10" />
      <p className="text-primary mt-4 text-xs font-bold tracking-[0.18em] uppercase">
        Prochaine phase
      </p>
      <h1 className="font-display mt-2 text-2xl font-bold">{label}</h1>
      <p className="text-muted-foreground mx-auto mt-2 max-w-lg text-sm leading-6">
        La structure, l’autorisation et la navigation sont prêtes. Les
        opérations métier de ce module seront ajoutées dans la phase prévue au
        plan d’implémentation.
      </p>
      <Link
        href="/admin"
        className="text-primary mt-5 inline-block text-sm font-semibold"
      >
        Retour au tableau de bord
      </Link>
    </div>
  );
}
