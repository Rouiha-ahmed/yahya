"use client";

import { Button } from "@/components/ui/button";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="bg-card rounded-2xl border p-10 text-center">
      <h2 className="font-display text-xl font-bold">
        Impossible de charger cette page
      </h2>
      <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm">
        Une erreur inattendue est survenue. Réessayez ou consultez les journaux
        du serveur.
      </p>
      <Button className="mt-5" onClick={reset}>
        Réessayer
      </Button>
    </div>
  );
}
