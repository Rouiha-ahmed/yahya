"use client";

import { useActionState } from "react";
import { saveStoreSettingsAction } from "@/features/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Value = {
  storeName: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  announcementFr: string | null;
  announcementAr: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  whatsappNumber: string | null;
  socialLinks: unknown;
  policies: unknown;
};

export function StoreSettingsForm({ value }: { value: Value }) {
  const [state, action, pending] = useActionState(saveStoreSettingsAction, {});
  const social = (value.socialLinks ?? {}) as Record<string, string>;
  const policies = (value.policies ?? {}) as Record<string, string>;
  return (
    <form action={action} className="space-y-8">
      {state.error && (
        <p className="bg-destructive/10 text-destructive rounded-xl p-3 text-sm">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="bg-primary/10 text-primary rounded-xl p-3 text-sm">
          {state.success}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="storeName">Nom de la boutique</Label>
          <Input
            id="storeName"
            name="storeName"
            defaultValue={value.storeName}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="logoUrl">URL du logo</Label>
          <Input
            id="logoUrl"
            name="logoUrl"
            defaultValue={value.logoUrl ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="primaryColor">Couleur principale</Label>
          <Input
            id="primaryColor"
            name="primaryColor"
            type="color"
            defaultValue={value.primaryColor}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="secondaryColor">Couleur secondaire</Label>
          <Input
            id="secondaryColor"
            name="secondaryColor"
            type="color"
            defaultValue={value.secondaryColor}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="announcementFr">Annonce française</Label>
          <Input
            id="announcementFr"
            name="announcementFr"
            defaultValue={value.announcementFr ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="announcementAr">Annonce arabe</Label>
          <Input
            id="announcementAr"
            name="announcementAr"
            dir="rtl"
            defaultValue={value.announcementAr ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="contactEmail">E-mail</Label>
          <Input
            id="contactEmail"
            name="contactEmail"
            type="email"
            defaultValue={value.contactEmail ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="contactPhone">Téléphone</Label>
          <Input
            id="contactPhone"
            name="contactPhone"
            defaultValue={value.contactPhone ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="whatsappNumber">WhatsApp</Label>
          <Input
            id="whatsappNumber"
            name="whatsappNumber"
            defaultValue={value.whatsappNumber ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="facebook">Facebook</Label>
          <Input
            id="facebook"
            name="facebook"
            defaultValue={social.facebook ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="instagram">Instagram</Label>
          <Input
            id="instagram"
            name="instagram"
            defaultValue={social.instagram ?? ""}
          />
        </div>
      </div>
      <div className="grid gap-5">
        <div className="space-y-2">
          <Label htmlFor="privacy">Politique de confidentialité</Label>
          <Textarea
            id="privacy"
            name="privacy"
            defaultValue={policies.privacy ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="terms">Conditions générales</Label>
          <Textarea
            id="terms"
            name="terms"
            defaultValue={policies.terms ?? ""}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="shippingReturns">Livraison et retours</Label>
          <Textarea
            id="shippingReturns"
            name="shippingReturns"
            defaultValue={policies.shippingReturns ?? ""}
          />
        </div>
      </div>
      <Button disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer les paramètres"}
      </Button>
    </form>
  );
}
