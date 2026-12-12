"use client";

import { useActionState, useEffect } from "react";
import { LoaderCircle, Save } from "lucide-react";
import {
  saveProductAction,
  type ProductFormValues,
} from "@/features/products/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import {
  ProductCategorySelector,
  type ProductCategoryOption,
} from "@/components/admin/product-category-selector";

type ProductValue = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  barcode: string | null;
  description: string;
  shortDescription: string | null;
  categoryId: string | null;
  categories: Array<{ categoryId: string }>;
  regularPrice: number;
  salePrice: number | null;
  purchaseCost: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  weightGrams: number | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
  images: Array<{ url: string }>;
  variants: Array<{
    name: string;
    sku: string;
    stockQuantity: number;
    regularPrice: number | null;
    optionValues: unknown;
  }>;
};

function mad(value: number | null) {
  return value === null ? "" : (value / 100).toFixed(2);
}

function FieldError({ id, messages }: { id: string; messages?: string[] }) {
  if (!messages?.length) return null;
  return (
    <p id={id} className="text-destructive text-sm" role="alert">
      {messages[0]}
    </p>
  );
}

export function ProductForm({
  product,
  categories,
}: {
  product?: ProductValue;
  categories: ProductCategoryOption[];
}) {
  const [state, action, pending] = useActionState(saveProductAction, {});
  const submitted = state.values;
  const attempt = state.attempt ?? 0;
  const errors = state.fieldErrors ?? {};
  const errorSummary = [...new Set(Object.values(errors).flat())];

  useEffect(() => {
    if (!state.attempt) return;
    const firstInvalid = document.querySelector<HTMLElement>(
      "[data-product-form] [aria-invalid='true']",
    );
    firstInvalid?.focus({ preventScroll: true });
    firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [state.attempt]);

  const variants = product?.variants
    .map((variant) => {
      const options = variant.optionValues as Record<string, string>;
      return [
        variant.name,
        variant.sku,
        String(variant.stockQuantity),
        variant.regularPrice ? mad(variant.regularPrice) : "",
        options.color ?? "",
        options.size ?? "",
      ].join("|");
    })
    .join("\n");

  function fieldProps(field: keyof ProductFormValues) {
    const invalid = Boolean(errors[field]?.length);
    return {
      "aria-invalid": invalid,
      "aria-describedby": invalid ? `${field}-error` : undefined,
    } as const;
  }

  return (
    <form
      action={action}
      noValidate
      data-product-form
      className="grid gap-6 xl:grid-cols-[1fr_340px]"
    >
      {product && <input type="hidden" name="id" value={product.id} />}
      <div className="space-y-6">
        {state.error && (
          <div
            className="border-destructive/30 bg-destructive/10 text-destructive rounded-xl border p-4 text-sm"
            role="alert"
          >
            <p className="font-semibold">{state.error}</p>
            {errorSummary.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {errorSummary.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Informations</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="name">Nom du produit</Label>
              <Input
                key={`name-${attempt}`}
                id="name"
                name="name"
                required
                defaultValue={submitted?.name ?? product?.name ?? ""}
                {...fieldProps("name")}
              />
              <FieldError id="name-error" messages={errors.name} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input
                key={`slug-${attempt}`}
                id="slug"
                name="slug"
                defaultValue={submitted?.slug ?? product?.slug ?? ""}
                placeholder="généré automatiquement"
                {...fieldProps("slug")}
              />
              <FieldError id="slug-error" messages={errors.slug} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sku">SKU</Label>
              <Input
                key={`sku-${attempt}`}
                id="sku"
                name="sku"
                required
                defaultValue={submitted?.sku ?? product?.sku ?? ""}
                {...fieldProps("sku")}
              />
              <FieldError id="sku-error" messages={errors.sku} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="barcode">Code-barres</Label>
              <Input
                key={`barcode-${attempt}`}
                id="barcode"
                name="barcode"
                defaultValue={submitted?.barcode ?? product?.barcode ?? ""}
                {...fieldProps("barcode")}
              />
              <FieldError id="barcode-error" messages={errors.barcode} />
            </div>
            <ProductCategorySelector
              categories={categories}
              initialPrimaryId={
                submitted?.categoryIds[0] ?? product?.categoryId
              }
              initialCategoryIds={
                submitted?.categoryIds ??
                product?.categories.map((category) => category.categoryId) ??
                []
              }
              validationError={errors.categoryIds?.[0]}
            />
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="shortDescription">Description courte</Label>
              <Input
                key={`shortDescription-${attempt}`}
                id="shortDescription"
                name="shortDescription"
                defaultValue={
                  submitted?.shortDescription ?? product?.shortDescription ?? ""
                }
                {...fieldProps("shortDescription")}
              />
              <FieldError
                id="shortDescription-error"
                messages={errors.shortDescription}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                key={`description-${attempt}`}
                id="description"
                name="description"
                required
                defaultValue={
                  submitted?.description ?? product?.description ?? ""
                }
                {...fieldProps("description")}
              />
              <FieldError
                id="description-error"
                messages={errors.description}
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Images et variantes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <ImageUploadField
              initialUrls={
                submitted?.imageUrls ??
                product?.images.map((image) => image.url) ??
                []
              }
              validationError={errors.imageUrls?.[0]}
            />
            <div className="space-y-2">
              <Label htmlFor="variants">Variantes</Label>
              <Textarea
                key={`variants-${attempt}`}
                id="variants"
                name="variants"
                defaultValue={submitted?.variants ?? variants ?? ""}
                placeholder="Nom|SKU|Stock|Prix MAD|Couleur|Taille"
                {...fieldProps("variants")}
              />
              <FieldError id="variants-error" messages={errors.variants} />
              <p className="text-muted-foreground text-xs">
                Une variante par ligne. Exemple : Rouge /
                M|TSHIRT-R-M|10|199.00|Rouge|M
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Publication</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="status">Statut</Label>
              <Select
                key={`status-${attempt}`}
                id="status"
                name="status"
                defaultValue={submitted?.status ?? product?.status ?? "DRAFT"}
                {...fieldProps("status")}
              >
                <option value="DRAFT">Brouillon</option>
                <option value="ACTIVE">Publié</option>
                <option value="ARCHIVED">Archivé</option>
              </Select>
              <FieldError id="status-error" messages={errors.status} />
            </div>
            <label className="flex items-center gap-3 text-sm font-medium">
              <input
                key={`isFeatured-${attempt}`}
                type="checkbox"
                name="isFeatured"
                defaultChecked={
                  submitted?.isFeatured ?? product?.isFeatured ?? false
                }
                className="accent-primary size-4"
              />{" "}
              Produit vedette
            </label>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Prix et stock</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="regularPrice">Prix normal (MAD)</Label>
              <Input
                key={`regularPrice-${attempt}`}
                id="regularPrice"
                name="regularPrice"
                inputMode="decimal"
                required
                defaultValue={
                  submitted?.regularPrice ??
                  (product ? mad(product.regularPrice) : "")
                }
                {...fieldProps("regularPrice")}
              />
              <FieldError
                id="regularPrice-error"
                messages={errors.regularPrice}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salePrice">Prix promotionnel</Label>
              <Input
                key={`salePrice-${attempt}`}
                id="salePrice"
                name="salePrice"
                inputMode="decimal"
                defaultValue={
                  submitted?.salePrice ??
                  (product ? mad(product.salePrice) : "")
                }
                {...fieldProps("salePrice")}
              />
              <FieldError id="salePrice-error" messages={errors.salePrice} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchaseCost">Coût d’achat</Label>
              <Input
                key={`purchaseCost-${attempt}`}
                id="purchaseCost"
                name="purchaseCost"
                inputMode="decimal"
                defaultValue={
                  submitted?.purchaseCost ??
                  (product ? mad(product.purchaseCost) : "")
                }
                {...fieldProps("purchaseCost")}
              />
              <FieldError
                id="purchaseCost-error"
                messages={errors.purchaseCost}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stockQuantity">Stock</Label>
              <Input
                key={`stockQuantity-${attempt}`}
                id="stockQuantity"
                name="stockQuantity"
                type="number"
                min="0"
                required
                defaultValue={
                  submitted?.stockQuantity ?? product?.stockQuantity ?? "0"
                }
                {...fieldProps("stockQuantity")}
              />
              <FieldError
                id="stockQuantity-error"
                messages={errors.stockQuantity}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lowStockThreshold">Seuil stock faible</Label>
              <Input
                key={`lowStockThreshold-${attempt}`}
                id="lowStockThreshold"
                name="lowStockThreshold"
                type="number"
                min="0"
                defaultValue={
                  submitted?.lowStockThreshold ??
                  product?.lowStockThreshold ??
                  "5"
                }
                {...fieldProps("lowStockThreshold")}
              />
              <FieldError
                id="lowStockThreshold-error"
                messages={errors.lowStockThreshold}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="weightGrams">Poids (grammes)</Label>
              <Input
                key={`weightGrams-${attempt}`}
                id="weightGrams"
                name="weightGrams"
                type="number"
                min="1"
                defaultValue={
                  submitted?.weightGrams ?? product?.weightGrams ?? ""
                }
                {...fieldProps("weightGrams")}
              />
              <FieldError
                id="weightGrams-error"
                messages={errors.weightGrams}
              />
            </div>
          </CardContent>
        </Card>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          {pending
            ? "Enregistrement…"
            : product
              ? "Enregistrer"
              : "Créer le produit"}
        </Button>
      </div>
    </form>
  );
}
