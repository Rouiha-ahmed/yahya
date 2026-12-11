import Link from "next/link";
import { ShieldX } from "lucide-react";

export default function ForbiddenPage() {
  return (
    <div className="bg-card rounded-2xl border p-10 text-center">
      <ShieldX className="text-destructive mx-auto size-10" />
      <h1 className="font-display mt-4 text-2xl font-bold">
        Accès non autorisé
      </h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Votre rôle ne permet pas d’accéder à ce module.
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
