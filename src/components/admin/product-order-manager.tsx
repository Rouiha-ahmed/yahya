"use client";

import { useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  LoaderCircle,
  RotateCcw,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import {
  resetProductOrderAction,
  saveProductOrderAction,
} from "@/features/products/management-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type OrderableProduct = {
  id: string;
  name: string;
  sku: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  sortOrder: number;
};

export function ProductOrderManager({
  products,
}: {
  products: OrderableProduct[];
}) {
  const [items, setItems] = useState(products);
  const [savedIds, setSavedIds] = useState(products.map(({ id }) => id));
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pending, startTransition] = useTransition();
  const dirty = items.some((item, index) => item.id !== savedIds[index]);

  function move(fromIndex: number, toIndex: number) {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= items.length ||
      toIndex >= items.length
    )
      return;
    setItems((current) => {
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return current;
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  function save() {
    startTransition(async () => {
      const ids = items.map(({ id }) => id);
      const result = await saveProductOrderAction(ids);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setSavedIds(result.productIds ?? ids);
      toast.success(result.success);
    });
  }

  function reset() {
    startTransition(async () => {
      const result = await resetProductOrderAction();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      const order = new Map(
        (result.productIds ?? []).map((id, index) => [id, index]),
      );
      setItems((current) =>
        [...current].sort(
          (left, right) =>
            (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0),
        ),
      );
      setSavedIds(result.productIds ?? []);
      setConfirmReset(false);
      toast.success(result.success);
    });
  }

  return (
    <>
      <div className="bg-card overflow-hidden rounded-2xl border">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div>
            <p className="font-semibold">Ordre global de la boutique</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Cette vue contient tous les produits, sans filtre ni pagination.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={
                dirty
                  ? "rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700"
                  : "text-muted-foreground px-3 py-1 text-xs"
              }
            >
              {dirty ? "Modifications non enregistrées" : "Ordre enregistré"}
            </span>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmReset(true)}
              disabled={pending || !items.length}
            >
              <RotateCcw className="size-4" /> Réinitialiser
            </Button>
            <Button type="button" onClick={save} disabled={pending || !dirty}>
              {pending ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Enregistrer l’ordre
            </Button>
          </div>
        </div>
        {items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/60 text-muted-foreground text-xs">
                <tr>
                  <th className="w-14 p-4">
                    <span className="sr-only">Déplacer</span>
                  </th>
                  <th className="w-28 p-4">Position</th>
                  <th className="p-4">Produit</th>
                  <th className="p-4">Statut</th>
                  <th className="p-4 text-right">Ajuster</th>
                </tr>
              </thead>
              <tbody>
                {items.map((product, index) => (
                  <tr
                    key={product.id}
                    draggable={!pending}
                    onDragStart={() => setDraggedId(product.id)}
                    onDragEnd={() => setDraggedId(null)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => {
                      if (!draggedId) return;
                      move(
                        items.findIndex(({ id }) => id === draggedId),
                        index,
                      );
                      setDraggedId(null);
                    }}
                    className={
                      draggedId === product.id
                        ? "border-t opacity-50"
                        : "border-t"
                    }
                  >
                    <td className="p-4">
                      <GripVertical
                        className="text-muted-foreground size-5 cursor-grab"
                        aria-hidden="true"
                      />
                    </td>
                    <td className="p-4">
                      <Input
                        aria-label={`Position de ${product.name}`}
                        type="number"
                        min={1}
                        max={items.length}
                        value={index + 1}
                        disabled={pending}
                        onChange={(event) =>
                          move(
                            index,
                            Math.max(
                              0,
                              Math.min(
                                items.length - 1,
                                Number(event.target.value) - 1,
                              ),
                            ),
                          )
                        }
                        className="h-9 w-20"
                      />
                    </td>
                    <td className="p-4">
                      <p className="font-semibold">{product.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {product.sku}
                      </p>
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
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Monter ${product.name}`}
                          disabled={pending || index === 0}
                          onClick={() => move(index, index - 1)}
                        >
                          <ArrowUp className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Descendre ${product.name}`}
                          disabled={pending || index === items.length - 1}
                          onClick={() => move(index, index + 1)}
                        >
                          <ArrowDown className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-muted-foreground p-12 text-center text-sm">
            Aucun produit à ordonner.
          </p>
        )}
      </div>

      {confirmReset && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirmer la réinitialisation de l’ordre"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-background w-full max-w-lg rounded-2xl border p-6 shadow-2xl">
            <h2 className="font-display text-xl font-extrabold">
              Réinitialiser l’ordre ?
            </h2>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              Tous les produits seront classés du plus récent au plus ancien.
              L’ordre manuel actuel sera remplacé.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmReset(false)}
                disabled={pending}
              >
                Annuler
              </Button>
              <Button type="button" onClick={reset} disabled={pending}>
                {pending && <LoaderCircle className="size-4 animate-spin" />}
                Confirmer
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
