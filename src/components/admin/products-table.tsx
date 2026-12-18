"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { AlertTriangle, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { bulkProductAction } from "@/features/products/actions";
import { deleteProductsAction } from "@/features/products/management-actions";
import { formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

export type AdminProductRow = {
  id: string;
  name: string;
  sku: string;
  categoryNames: string[];
  regularPrice: number;
  salePrice: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  sortOrder: number;
};

export function ProductsTable({ products }: { products: AdminProductRow[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("");
  const [deleting, setDeleting] = useState<string[] | null>(null);
  const [pending, startTransition] = useTransition();
  const selectedSet = new Set(selected);
  const allSelected =
    products.length > 0 && products.every(({ id }) => selectedSet.has(id));

  function toggleAll() {
    setSelected(allSelected ? [] : products.map(({ id }) => id));
  }

  function applyBulkAction() {
    if (!selected.length) {
      toast.error("Sélectionnez au moins un produit.");
      return;
    }
    if (bulkAction === "DELETE") {
      setDeleting(selected);
      return;
    }
    if (!["ACTIVE", "DRAFT", "ARCHIVED"].includes(bulkAction)) {
      toast.error("Choisissez une action groupée.");
      return;
    }
    startTransition(async () => {
      const formData = new FormData();
      selected.forEach((id) => formData.append("productIds", id));
      formData.set("action", bulkAction);
      await bulkProductAction(formData);
      setSelected([]);
      setBulkAction("");
      toast.success("Statut des produits mis à jour.");
      router.refresh();
    });
  }

  function confirmDelete() {
    if (!deleting?.length) return;
    startTransition(async () => {
      const result = await deleteProductsAction(deleting);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.success);
      setDeleting(null);
      setSelected((current) => current.filter((id) => !deleting.includes(id)));
      router.refresh();
    });
  }

  return (
    <>
      <div className="bg-card overflow-hidden rounded-2xl border">
        <div className="flex flex-wrap items-center gap-3 border-b p-3">
          <Select
            value={bulkAction}
            onChange={(event) => setBulkAction(event.target.value)}
            className="max-w-64"
            aria-label="Action groupée"
          >
            <option value="">Action groupée</option>
            <option value="ACTIVE">Publier</option>
            <option value="DRAFT">Mettre en brouillon</option>
            <option value="ARCHIVED">Archiver</option>
            <option value="DELETE">Supprimer</option>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={applyBulkAction}
            disabled={pending}
          >
            {pending && <LoaderCircle className="size-4 animate-spin" />}
            Appliquer
          </Button>
          {selected.length > 0 && (
            <span className="text-muted-foreground text-xs">
              {selected.length} sélectionné{selected.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
        {products.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/60 text-muted-foreground text-xs">
                <tr>
                  <th className="p-4">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Sélectionner tous les produits"
                      className="accent-primary size-4"
                    />
                  </th>
                  <th className="p-4">Ordre</th>
                  <th className="p-4">Produit</th>
                  <th className="p-4">Catégorie</th>
                  <th className="p-4">Prix</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Statut</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id} className="border-t">
                    <td className="p-4">
                      <input
                        type="checkbox"
                        checked={selectedSet.has(product.id)}
                        onChange={() =>
                          setSelected((current) =>
                            current.includes(product.id)
                              ? current.filter((id) => id !== product.id)
                              : [...current, product.id],
                          )
                        }
                        aria-label={`Sélectionner ${product.name}`}
                        className="accent-primary size-4"
                      />
                    </td>
                    <td className="text-muted-foreground p-4 tabular-nums">
                      {product.sortOrder + 1}
                    </td>
                    <td className="p-4">
                      <p className="font-semibold">{product.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {product.sku}
                      </p>
                    </td>
                    <td className="text-muted-foreground p-4">
                      {product.categoryNames.length
                        ? product.categoryNames.join(", ")
                        : "—"}
                    </td>
                    <td className="p-4 font-semibold">
                      {formatMoney(product.salePrice ?? product.regularPrice)}
                    </td>
                    <td className="p-4">
                      <span
                        className={
                          product.stockQuantity <= product.lowStockThreshold
                            ? "font-semibold text-amber-600"
                            : ""
                        }
                      >
                        {product.stockQuantity}
                      </span>
                    </td>
                    <td className="p-4">
                      <Badge
                        className={
                          product.status === "ACTIVE"
                            ? "bg-primary/10 text-primary"
                            : product.status === "ARCHIVED"
                              ? "bg-destructive/10 text-destructive"
                              : ""
                        }
                      >
                        {product.status}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-1">
                        <Link
                          href={`/admin/products/${product.id}`}
                          className="text-primary hover:bg-muted rounded-lg px-2 py-2 text-xs font-semibold"
                        >
                          Voir
                        </Link>
                        <Link
                          href={`/admin/products/${product.id}/edit`}
                          aria-label={`Modifier ${product.name}`}
                          className="hover:bg-muted rounded-lg p-2"
                        >
                          <Pencil className="size-4" />
                        </Link>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Supprimer ${product.name}`}
                          onClick={() => setDeleting([product.id])}
                          className="text-destructive size-9"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-muted-foreground p-12 text-center text-sm">
            Aucun produit ne correspond aux filtres.
          </div>
        )}
      </div>

      {deleting && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirmer la suppression des produits"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-background w-full max-w-lg rounded-2xl border p-6 shadow-2xl">
            <div className="bg-destructive/10 text-destructive flex size-11 items-center justify-center rounded-full">
              <AlertTriangle className="size-5" />
            </div>
            <h2 className="font-display mt-4 text-xl font-extrabold">
              Supprimer {deleting.length} produit
              {deleting.length === 1 ? "" : "s"} ?
            </h2>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              Les produits sans historique seront supprimés définitivement. Ceux
              liés à une commande, un mouvement de stock, une réservation ou un
              avis seront archivés et retirés de la boutique.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleting(null)}
                disabled={pending}
              >
                Annuler
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={confirmDelete}
                disabled={pending}
              >
                {pending ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                Confirmer la suppression
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
