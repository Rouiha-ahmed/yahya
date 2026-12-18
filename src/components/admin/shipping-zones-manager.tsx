"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, Pencil, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  deleteShippingZoneAction,
  saveShippingZoneAction,
  toggleShippingZoneAction,
  type ShippingActionState,
} from "@/features/shipping/actions";
import { formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type ShippingZoneRow = {
  id: string;
  city: string;
  cityAr: string | null;
  deliveryFeeAmount: number;
  freeShippingThreshold: number | null;
  estimatedMinDays: number;
  estimatedMaxDays: number;
  isActive: boolean;
  archivedAt: string | null;
};

function moneyInput(amount: number | null) {
  return amount === null ? "" : (amount / 100).toFixed(2);
}

export function ShippingZonesManager({ zones }: { zones: ShippingZoneRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<ShippingZoneRow | null>(null);
  const [deleting, setDeleting] = useState<ShippingZoneRow | null>(null);
  const [pending, startTransition] = useTransition();

  function finish(result: ShippingActionState, close?: () => void) {
    if (result.error) {
      toast.error(
        Object.values(result.fieldErrors ?? {})[0]?.[0] ?? result.error,
      );
      return;
    }
    toast.success(result.success);
    close?.();
    router.refresh();
  }

  function create(formData: FormData) {
    if (!formData.has("isActive")) formData.set("isActive", "on");
    startTransition(async () => {
      const result = await saveShippingZoneAction(formData);
      finish(result);
      if (!result.error) {
        const form = document.getElementById(
          "create-shipping-zone",
        ) as HTMLFormElement | null;
        form?.reset();
      }
    });
  }

  function update(formData: FormData) {
    startTransition(async () =>
      finish(await saveShippingZoneAction(formData), () => setEditing(null)),
    );
  }

  function toggle(zone: ShippingZoneRow) {
    const formData = new FormData();
    formData.set("id", zone.id);
    startTransition(async () =>
      finish(await toggleShippingZoneAction(formData)),
    );
  }

  function remove() {
    if (!deleting) return;
    const formData = new FormData();
    formData.set("id", deleting.id);
    startTransition(async () =>
      finish(await deleteShippingZoneAction(formData), () => setDeleting(null)),
    );
  }

  return (
    <>
      <form
        id="create-shipping-zone"
        action={create}
        className="bg-card grid gap-3 rounded-2xl border p-5 md:grid-cols-3 xl:grid-cols-7"
      >
        <Input name="city" placeholder="Ville" required disabled={pending} />
        <Input
          name="cityAr"
          placeholder="Ville arabe"
          dir="rtl"
          disabled={pending}
        />
        <Input
          name="fee"
          type="number"
          step="0.01"
          min="0"
          placeholder="Frais MAD"
          required
          disabled={pending}
        />
        <Input
          name="freeThreshold"
          type="number"
          step="0.01"
          min="0"
          placeholder="Gratuit dès MAD"
          disabled={pending}
        />
        <Input
          name="minDays"
          type="number"
          min="0"
          defaultValue="1"
          aria-label="Jours minimum"
          required
          disabled={pending}
        />
        <Input
          name="maxDays"
          type="number"
          min="0"
          defaultValue="3"
          aria-label="Jours maximum"
          required
          disabled={pending}
        />
        <Button disabled={pending}>
          {pending && <LoaderCircle className="size-4 animate-spin" />}
          Ajouter
        </Button>
      </form>

      <div className="bg-card overflow-hidden rounded-2xl border">
        <div className="divide-y">
          {zones.map((zone) => (
            <div
              key={zone.id}
              className="flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{zone.city}</p>
                  {zone.cityAr && (
                    <span className="text-muted-foreground text-sm" dir="rtl">
                      {zone.cityAr}
                    </span>
                  )}
                  <Badge
                    className={
                      zone.archivedAt
                        ? "bg-destructive/10 text-destructive"
                        : zone.isActive
                          ? "bg-primary/10 text-primary"
                          : ""
                    }
                  >
                    {zone.archivedAt
                      ? "Archivée"
                      : zone.isActive
                        ? "Active"
                        : "Inactive"}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-1 text-sm">
                  {formatMoney(zone.deliveryFeeAmount)} ·{" "}
                  {zone.estimatedMinDays}–{zone.estimatedMaxDays} jours
                  {zone.freeShippingThreshold !== null
                    ? ` · gratuit dès ${formatMoney(zone.freeShippingThreshold)}`
                    : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(zone)}
                  disabled={pending}
                >
                  <Pencil className="size-4" /> Modifier
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => toggle(zone)}
                  disabled={pending}
                >
                  {zone.isActive ? "Désactiver" : "Activer"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleting(zone)}
                  disabled={pending || Boolean(zone.archivedAt)}
                  className="text-destructive"
                >
                  <Trash2 className="size-4" /> Supprimer
                </Button>
              </div>
            </div>
          ))}
          {!zones.length && (
            <p className="text-muted-foreground p-12 text-center text-sm">
              Aucune ville de livraison configurée.
            </p>
          )}
        </div>
      </div>

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Modifier ${editing.city}`}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
        >
          <form
            key={editing.id}
            action={update}
            className="bg-background w-full max-w-2xl rounded-2xl border p-6 shadow-2xl"
          >
            <input type="hidden" name="id" value={editing.id} />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold">
                  Modifier {editing.city}
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  Les changements sont appliqués au prochain devis de livraison.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setEditing(null)}
              >
                <X className="size-5" />
              </Button>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="shipping-city">Ville</Label>
                <Input
                  id="shipping-city"
                  name="city"
                  defaultValue={editing.city}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shipping-city-ar">Ville arabe</Label>
                <Input
                  id="shipping-city-ar"
                  name="cityAr"
                  defaultValue={editing.cityAr ?? ""}
                  dir="rtl"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shipping-fee">Frais (MAD)</Label>
                <Input
                  id="shipping-fee"
                  name="fee"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={moneyInput(editing.deliveryFeeAmount)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shipping-threshold">
                  Livraison gratuite dès (MAD)
                </Label>
                <Input
                  id="shipping-threshold"
                  name="freeThreshold"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={moneyInput(editing.freeShippingThreshold)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shipping-min-days">Délai minimum</Label>
                <Input
                  id="shipping-min-days"
                  name="minDays"
                  type="number"
                  min="0"
                  defaultValue={editing.estimatedMinDays}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="shipping-max-days">Délai maximum</Label>
                <Input
                  id="shipping-max-days"
                  name="maxDays"
                  type="number"
                  min="0"
                  defaultValue={editing.estimatedMaxDays}
                  required
                />
              </div>
              <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2">
                <input
                  type="checkbox"
                  name="isActive"
                  defaultChecked={editing.isActive}
                  className="accent-primary size-4"
                />
                Ville active et disponible au checkout
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-3 border-t pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
                disabled={pending}
              >
                Annuler
              </Button>
              <Button disabled={pending}>
                {pending && <LoaderCircle className="size-4 animate-spin" />}
                Enregistrer
              </Button>
            </div>
          </form>
        </div>
      )}

      {deleting && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirmer la suppression de la ville"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="bg-background w-full max-w-lg rounded-2xl border p-6 shadow-2xl">
            <h2 className="font-display text-xl font-extrabold">
              Supprimer {deleting.city} ?
            </h2>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              La ville sera supprimée si elle n’a jamais été utilisée. Si des
              commandes historiques la référencent, elle sera archivée et
              retirée du checkout.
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
                onClick={remove}
                disabled={pending}
              >
                {pending ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Trash2 className="size-4" />
                )}
                Confirmer
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
