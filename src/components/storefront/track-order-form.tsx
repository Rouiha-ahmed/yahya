"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatCasablancaDate } from "@/lib/utils";

type Result = {
  reference: string;
  status: string;
  paymentStatus: string;
  updatedAt: string;
};

export function TrackOrderForm() {
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/orders/track", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        reference: data.get("reference"),
        phone: data.get("phone"),
      }),
    });
    const body = (await response.json()) as Result & { error?: string };
    if (!response.ok) setError(body.error ?? "Commande introuvable.");
    else setResult(body);
    setLoading(false);
  }
  return (
    <div className="space-y-6">
      <form
        onSubmit={submit}
        className="bg-card space-y-5 rounded-2xl border p-6"
      >
        <div className="space-y-2">
          <Label htmlFor="tracking-reference">Référence</Label>
          <Input
            id="tracking-reference"
            name="reference"
            required
            placeholder="AT-20261130-XXXXXXXX"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tracking-phone">Téléphone utilisé</Label>
          <Input
            id="tracking-phone"
            name="phone"
            required
            placeholder="06XXXXXXXX"
          />
        </div>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
        <Button className="w-full" disabled={loading}>
          {loading ? "Recherche…" : "Suivre la commande"}
        </Button>
      </form>
      {result && (
        <div className="bg-card rounded-2xl border p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">{result.reference}</p>
            <Badge className="bg-primary/10 text-primary">
              {result.status}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-3 text-sm">
            Dernière mise à jour : {formatCasablancaDate(result.updatedAt)}
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            Paiement : {result.paymentStatus}
          </p>
        </div>
      )}
    </div>
  );
}
