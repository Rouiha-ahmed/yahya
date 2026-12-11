"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";
import { formatMoney } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StoreImage } from "@/components/ui/store-image";

type Quote = {
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
};

export function CartPage({
  cities,
}: {
  cities: Array<{ code: string; city: string; deliveryFeeAmount: number }>;
}) {
  const {
    items,
    removeItem,
    setQuantity,
    shippingCity,
    setShippingCity,
    couponCode,
    setCouponCode,
  } = useCartStore();
  const [couponInput, setCouponInput] = useState(couponCode);
  const requestKey = JSON.stringify({
    items: items.map(({ productId, variantId, quantity }) => ({
      productId,
      variantId,
      quantity,
    })),
    city: shippingCity,
    couponCode,
  });
  const [result, setResult] = useState<{
    key: string;
    quote: Quote | null;
    error: string | null;
  } | null>(null);
  const currentResult = result?.key === requestKey ? result : null;
  const quote = currentResult?.quote ?? null;
  const error = currentResult?.error ?? null;
  const loading = items.length > 0 && currentResult === null;

  useEffect(() => {
    if (!items.length) {
      return;
    }
    const controller = new AbortController();
    fetch("/api/checkout/quote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        items: items.map(({ productId, variantId, quantity }) => ({
          productId,
          variantId,
          quantity,
        })),
        city: shippingCity || undefined,
        couponCode: couponCode || undefined,
      }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json()) as Quote & { error?: string };
        if (!response.ok) throw new Error(body.error);
        setResult({ key: requestKey, quote: body, error: null });
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError")
          return;
        setResult({
          key: requestKey,
          quote: null,
          error: caught instanceof Error ? caught.message : "Calcul impossible",
        });
      });
    return () => controller.abort();
  }, [items, shippingCity, couponCode, requestKey]);

  if (!items.length)
    return (
      <section className="mx-auto max-w-3xl px-4 py-24 text-center">
        <ShoppingBag className="text-muted-foreground mx-auto size-12" />
        <h1 className="font-display mt-5 text-3xl font-extrabold">
          Votre panier est vide
        </h1>
        <p className="text-muted-foreground mt-3 text-sm">
          Découvrez notre sélection et ajoutez vos produits préférés.
        </p>
        <Link href="/products" className={`${buttonVariants()} mt-7`}>
          Voir les produits
        </Link>
      </section>
    );

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-4xl font-extrabold">Votre panier</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {items.map((item) => (
            <article
              key={item.key}
              className="bg-card flex gap-4 rounded-2xl border p-4"
            >
              <div className="bg-muted relative size-24 shrink-0 overflow-hidden rounded-xl">
                {item.imageUrl ? (
                  <StoreImage
                    src={item.imageUrl}
                    alt={item.name}
                    fill
                    className="object-cover"
                    sizes="96px"
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/products/${item.slug}`}
                  className="hover:text-primary font-semibold"
                >
                  {item.name}
                </Link>
                {item.variantName && (
                  <p className="text-muted-foreground mt-1 text-xs">
                    {item.variantName}
                  </p>
                )}
                <p className="text-primary mt-2 font-bold">
                  {formatMoney(item.unitPrice)}
                </p>
                <div className="mt-3 flex items-center justify-between">
                  <div className="inline-flex items-center rounded-lg border">
                    <button
                      type="button"
                      onClick={() => setQuantity(item.key, item.quantity - 1)}
                      className="flex size-9 items-center justify-center"
                      aria-label="Diminuer"
                    >
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity(item.key, item.quantity + 1)}
                      className="flex size-9 items-center justify-center"
                      aria-label="Augmenter"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.key)}
                    className="text-muted-foreground hover:text-destructive flex size-9 items-center justify-center"
                    aria-label={`Retirer ${item.name}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
        <aside className="bg-card h-fit rounded-2xl border p-6 lg:sticky lg:top-24">
          <h2 className="font-display text-xl font-bold">Résumé</h2>
          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="cart-city"
                className="mb-2 block text-sm font-medium"
              >
                Ville de livraison
              </label>
              <Select
                id="cart-city"
                value={shippingCity}
                onChange={(event) => setShippingCity(event.target.value)}
              >
                <option value="">Choisir une ville</option>
                {cities.map((city) => (
                  <option key={city.code} value={city.code}>
                    {city.city} · {formatMoney(city.deliveryFeeAmount)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label
                htmlFor="coupon"
                className="mb-2 block text-sm font-medium"
              >
                Code promotionnel
              </label>
              <div className="flex gap-2">
                <Input
                  id="coupon"
                  value={couponInput}
                  onChange={(event) => setCouponInput(event.target.value)}
                  placeholder="PROMO"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCouponCode(couponInput)}
                >
                  Appliquer
                </Button>
              </div>
            </div>
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
            <dl className="space-y-3 border-t pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Sous-total</dt>
                <dd>{quote ? formatMoney(quote.subtotal) : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Livraison</dt>
                <dd>{quote ? formatMoney(quote.shippingFee) : "À calculer"}</dd>
              </div>
              {quote && quote.discount > 0 && (
                <div className="text-primary flex justify-between">
                  <dt>Réduction</dt>
                  <dd>-{formatMoney(quote.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t pt-4 text-lg font-bold">
                <dt>Total</dt>
                <dd>{quote ? formatMoney(quote.total) : "—"}</dd>
              </div>
            </dl>
            <Link
              href="/checkout"
              aria-disabled={!quote || !shippingCity || loading}
              className={`${buttonVariants({ size: "lg" })} w-full ${!quote || !shippingCity || loading ? "pointer-events-none opacity-50" : ""}`}
            >
              {loading ? "Calcul…" : "Passer la commande"}
            </Link>
          </div>
        </aside>
      </div>
    </section>
  );
}
