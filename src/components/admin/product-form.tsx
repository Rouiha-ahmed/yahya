"use client";

import { useActionState } from "react";
import { LoaderCircle, Save } from "lucide-react";
import { saveProductAction } from "@/features/products/actions";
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

export function ProductForm({
  product,
  categories,
}: {
  product?: ProductValue;
  categories: ProductCategoryOption[];
}) {
  const [state, action, pending] = useActionState(saveProductAction, {});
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

  return (
    <form action={action} className="grid gap-6 xl:grid-cols-[1fr_340px]">
      {product && <input type="hidden" name="id" value={product.id} />}
      <div className="space-y-6">
        {state.error && (
          <div className="border-destructive/30 bg-destructive/10 text-destructive rounded-xl border p-4 text-sm">
            {state.error}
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
                id="name"
                name="name"
                required
                defaultValue={product?.name}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input
                id="slug"
                name="slug"
                defaultValue={product?.slug}
                placeholder="généré automatiquement"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sku">SKU</Label>
              <Input id="sku" name="sku" required defaultValue={product?.sku} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="barcode">Code-barres</Label>
              <Input
                id="barcode"
                name="barcode"
                defaultValue={product?.barcode ?? ""}
              />
            </div>
            <ProductCategorySelector
              categories={categories}
              initialPrimaryId={product?.categoryId}
              initialCategoryIds={
                product?.categories.map((category) => category.categoryId) ?? []
              }
            />
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="shortDescription">Description courte</Label>
              <Input
                id="shortDescription"
                name="shortDescription"
                defaultValue={product?.shortDescription ?? ""}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                required
                defaultValue={product?.description}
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
              initialUrls={product?.images.map((image) => image.url) ?? []}
            />
            <div className="space-y-2">
              <Label htmlFor="variants">Variantes</Label>
              <Textarea
                id="variants"
                name="variants"
                defaultValue={variants}
                placeholder="Nom|SKU|Stock|Prix MAD|Couleur|Taille"
              />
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
                id="status"
                name="status"
                defaultValue={product?.status ?? "DRAFT"}
              >
                <option value="DRAFT">Brouillon</option>
                <option value="ACTIVE">Publié</option>
                <option value="ARCHIVED">Archivé</option>
              </Select>
            </div>
            <label className="flex items-center gap-3 text-sm font-medium">
              <input
                type="checkbox"
                name="isFeatured"
                defaultChecked={product?.isFeatured}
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
                id="regularPrice"
                name="regularPrice"
                inputMode="decimal"
                required
                defaultValue={product ? mad(product.regularPrice) : ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salePrice">Prix promotionnel</Label>
              <Input
                id="salePrice"
                name="salePrice"
                inputMode="decimal"
                defaultValue={product ? mad(product.salePrice) : ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="purchaseCost">Coût d’achat</Label>
              <Input
                id="purchaseCost"
                name="purchaseCost"
                inputMode="decimal"
                defaultValue={product ? mad(product.purchaseCost) : ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stockQuantity">Stock</Label>
              <Input
                id="stockQuantity"
                name="stockQuantity"
                type="number"
                min="0"
                required
                defaultValue={product?.stockQuantity ?? 0}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lowStockThreshold">Seuil stock faible</Label>
              <Input
                id="lowStockThreshold"
                name="lowStockThreshold"
                type="number"
                min="0"
                defaultValue={product?.lowStockThreshold ?? 5}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="weightGrams">Poids (grammes)</Label>
              <Input
                id="weightGrams"
                name="weightGrams"
                type="number"
                min="1"
                defaultValue={product?.weightGrams ?? ""}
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
          {product ? "Enregistrer" : "Créer le produit"}
        </Button>
      </div>
    </form>
  );
}
