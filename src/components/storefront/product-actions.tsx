"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingBag, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useCartStore } from "@/stores/cart-store";
import { formatMoney } from "@/lib/utils";
import { trackAddToCart } from "@/features/analytics/client";

type Variant = {
  id: string;
  name: string;
  sku: string;
  stockQuantity: number;
  regularPrice: number | null;
  salePrice: number | null;
  optionValues: unknown;
};

export function ProductActions({
  product,
}: {
  product: {
    id: string;
    name: string;
    slug: string;
    sku: string;
    stockQuantity: number;
    regularPrice: number;
    salePrice: number | null;
    imageUrl?: string;
    category?: string;
    variants: Variant[];
  };
}) {
  const router = useRouter();
  const addItem = useCartStore((state) => state.addItem);
  const [variantId, setVariantId] = useState(
    product.variants.length
      ? (product.variants.find((variant) => variant.stockQuantity > 0)?.id ??
          product.variants[0]?.id)
      : undefined,
  );
  const variant = useMemo(
    () => product.variants.find((item) => item.id === variantId),
    [product.variants, variantId],
  );
  const maxStock = variant ? variant.stockQuantity : product.stockQuantity;
  const unitPrice = variant
    ? (variant.salePrice ??
      variant.regularPrice ??
      product.salePrice ??
      product.regularPrice)
    : (product.salePrice ?? product.regularPrice);
  const [quantity, setQuantity] = useState(1);
  function add(buyNow = false) {
    if (maxStock <= 0 || (product.variants.length && !variant)) return;
    addItem({
      productId: product.id,
      variantId: variant?.id,
      name: product.name,
      slug: product.slug,
      sku: variant?.sku ?? product.sku,
      imageUrl: product.imageUrl,
      unitPrice,
      quantity,
      maxStock,
      variantName: variant?.name,
    });
    trackAddToCart({
      currency: "MAD",
      value: (unitPrice * quantity) / 100,
      items: [
        {
          id: product.id,
          name: product.name,
          category: product.category,
          quantity,
          unitPrice: unitPrice / 100,
        },
      ],
    });
    toast.success("Produit ajouté au panier");
    if (buyNow) router.push("/checkout");
  }
  return (
    <div className="space-y-5">
      {product.variants.length > 0 && (
        <div>
          <label htmlFor="variant" className="mb-2 block text-sm font-semibold">
            Variante
          </label>
          <Select
            id="variant"
            value={variantId}
            onChange={(event) => {
              setVariantId(event.target.value);
              setQuantity(1);
            }}
          >
            {product.variants.map((item) => (
              <option
                key={item.id}
                value={item.id}
                disabled={item.stockQuantity <= 0}
              >
                {item.name} ·{" "}
                {formatMoney(
                  item.salePrice ?? item.regularPrice ?? product.regularPrice,
                )}
                {item.stockQuantity <= 0 ? " — épuisé" : ""}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div>
        <p className="mb-2 text-sm font-semibold">Quantité</p>
        <div className="inline-flex items-center rounded-xl border">
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            className="flex size-11 items-center justify-center"
            aria-label="Diminuer"
          >
            <Minus className="size-4" />
          </button>
          <span className="w-10 text-center text-sm font-semibold">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() =>
              setQuantity((value) => Math.min(maxStock, value + 1))
            }
            className="flex size-11 items-center justify-center"
            aria-label="Augmenter"
          >
            <Plus className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button disabled={maxStock <= 0} onClick={() => add(false)}>
          <ShoppingBag className="size-4" /> Ajouter au panier
        </Button>
        <Button
          variant="outline"
          disabled={maxStock <= 0}
          onClick={() => add(true)}
        >
          <Zap className="size-4" /> Acheter maintenant
        </Button>
      </div>
      <p
        className={
          maxStock > 0
            ? "text-primary text-sm font-medium"
            : "text-destructive text-sm font-medium"
        }
      >
        {maxStock > 0 ? `${maxStock} en stock` : "Produit épuisé"}
      </p>
    </div>
  );
}
