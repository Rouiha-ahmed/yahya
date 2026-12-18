"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, PackageCheck } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  trackInitiateCheckout,
  trackPurchase,
} from "@/features/analytics/client";

type Quote = {
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
};

export function CheckoutForm({
  cities,
}: {
  cities: Array<{ code: string; city: string }>;
}) {
  const router = useRouter();
  const { items, shippingCity, setShippingCity, couponCode, clear } =
    useCartStore();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey] = useState(() => globalThis.crypto.randomUUID());

  useEffect(() => {
    if (!items.length || !shippingCity) return;
    fetch("/api/checkout/quote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: items.map(({ productId, variantId, quantity }) => ({
          productId,
          variantId,
          quantity,
        })),
        city: shippingCity,
        couponCode: couponCode || undefined,
      }),
    })
      .then(async (response) => {
        const body = (await response.json()) as Quote & { error?: string };
        if (!response.ok) throw new Error(body.error);
        setQuote(body);
        setError(null);
      })
      .catch((caught: unknown) =>
        setError(
          caught instanceof Error ? caught.message : "Calcul impossible",
        ),
      );
  }, [items, shippingCity, couponCode]);

  useEffect(() => {
    if (!quote || !items.length) return;
    trackInitiateCheckout(
      {
        currency: "MAD",
        value: quote.total / 100,
        items: items.map((item) => ({
          id: item.productId,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice / 100,
        })),
      },
      idempotencyKey,
    );
  }, [idempotencyKey, items, quote]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!items.length) {
      router.push("/cart");
      return;
    }
    setSubmitting(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    const response = await fetch("/api/checkout/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        idempotencyKey,
        fullName: data.get("fullName"),
        phone: data.get("phone"),
        city: shippingCity,
        address: data.get("address"),
        notes: data.get("notes") || undefined,
        couponCode: couponCode || undefined,
        items: items.map(({ productId, variantId, quantity }) => ({
          productId,
          variantId,
          quantity,
        })),
      }),
    });
    const result = (await response.json()) as {
      error?: string;
      reference?: string;
      totalAmount?: number;
      currency?: string;
    };
    if (!response.ok || !result.reference) {
      setError(result.error ?? "Impossible de créer la commande.");
      setSubmitting(false);
      return;
    }
    trackPurchase(
      {
        currency: result.currency ?? "MAD",
        value: (result.totalAmount ?? quote?.total ?? 0) / 100,
        items: items.map((item) => ({
          id: item.productId,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice / 100,
        })),
      },
      result.reference,
    );
    clear();
    router.replace(`/order-confirmation/${result.reference}`);
  }

  if (!items.length)
    return (
      <div className="bg-card rounded-2xl border p-10 text-center">
        <p className="text-muted-foreground text-sm">Votre panier est vide.</p>
        <Button className="mt-4" onClick={() => router.push("/products")}>
          Voir les produits
        </Button>
      </div>
    );
  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="bg-card space-y-6 rounded-2xl border p-6">
        <div>
          <h2 className="font-display text-xl font-bold">
            Informations de livraison
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Paiement en espèces à la réception.
          </p>
        </div>
        {error && (
          <div
            role="alert"
            className="border-destructive/30 bg-destructive/10 text-destructive rounded-xl border p-3 text-sm"
          >
            {error}
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="fullName">Nom complet</Label>
            <Input
              id="fullName"
              name="fullName"
              required
              minLength={3}
              autoComplete="name"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Téléphone</Label>
            <Input
              id="phone"
              name="phone"
              required
              placeholder="06XXXXXXXX"
              inputMode="tel"
              autoComplete="tel"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="checkout-city">Ville</Label>
            <Select
              id="checkout-city"
              value={shippingCity}
              onChange={(event) => setShippingCity(event.target.value)}
              required
            >
              <option value="">Choisir</option>
              {cities.map((city) => (
                <option key={city.code} value={city.code}>
                  {city.city}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="address">Adresse complète</Label>
            <Textarea
              id="address"
              name="address"
              required
              minLength={8}
              autoComplete="street-address"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="notes">Notes (facultatif)</Label>
            <Textarea
              id="notes"
              name="notes"
              placeholder="Repère, horaire préférable…"
            />
          </div>
        </div>
      </div>
      <aside className="bg-card h-fit rounded-2xl border p-6 lg:sticky lg:top-24">
        <h2 className="font-display text-xl font-bold">Votre commande</h2>
        <div className="mt-5 space-y-3 border-b pb-5">
          {items.map((item) => (
            <div key={item.key} className="flex justify-between gap-3 text-sm">
              <span>
                {item.quantity} × {item.name}
                {item.variantName ? ` (${item.variantName})` : ""}
              </span>
              <span className="shrink-0 font-medium">
                {formatMoney(item.unitPrice * item.quantity)}
              </span>
            </div>
          ))}
        </div>
        <dl className="space-y-3 py-5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Sous-total</dt>
            <dd>{quote ? formatMoney(quote.subtotal) : "…"}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Livraison</dt>
            <dd>{quote ? formatMoney(quote.shippingFee) : "…"}</dd>
          </div>
          {quote && quote.discount > 0 && (
            <div className="text-primary flex justify-between">
              <dt>Réduction</dt>
              <dd>-{formatMoney(quote.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t pt-4 text-lg font-bold">
            <dt>Total</dt>
            <dd>{quote ? formatMoney(quote.total) : "…"}</dd>
          </div>
        </dl>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!quote || submitting || !shippingCity}
        >
          {submitting ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <PackageCheck className="size-4" />
          )}
          {submitting ? "Enregistrement…" : "Confirmer la commande"}
        </Button>
        <p className="text-muted-foreground mt-3 text-center text-xs">
          Votre stock est réservé dès confirmation.
        </p>
      </aside>
    </form>
  );
}
