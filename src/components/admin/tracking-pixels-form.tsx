"use client";

import { useMemo, useState, useTransition, type SVGProps } from "react";
import {
  AlertTriangle,
  LoaderCircle,
  Music2,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  saveTrackingPixelsAction,
  type TrackingPixelState,
  type TrackingPixelValue,
} from "@/features/tracking-pixels/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function FacebookIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M13.7 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5H17V3.6c-.8-.1-1.6-.2-2.4-.2-2.4 0-4.1 1.5-4.1 4.2v2.3H7.8V13h2.7v8h3.2Z" />
    </svg>
  );
}

type Platform = "FACEBOOK" | "TIKTOK";
type EditablePixel = TrackingPixelValue & { clientKey: string };

const platformDetails = {
  FACEBOOK: {
    label: "Facebook Pixels",
    description: "Mesurez les visites et les conversions avec Meta Pixel.",
    placeholder: "Ex. 123456789012345",
    icon: FacebookIcon,
    accent: "bg-[#1877F2]/10 text-[#1877F2]",
  },
  TIKTOK: {
    label: "TikTok Pixels",
    description: "Suivez le parcours d’achat depuis vos campagnes TikTok.",
    placeholder: "Ex. CABCDEFGHIJK12345678",
    icon: Music2,
    accent: "bg-foreground/10 text-foreground",
  },
} as const;

function editable(pixels: TrackingPixelValue[]): EditablePixel[] {
  return pixels.map((pixel) => ({ ...pixel, clientKey: pixel.id }));
}

export function TrackingPixelsForm({
  facebook,
  tiktok,
}: {
  facebook: TrackingPixelValue[];
  tiktok: TrackingPixelValue[];
}) {
  const [platform, setPlatform] = useState<Platform>("FACEBOOK");
  const [configs, setConfigs] = useState<Record<Platform, EditablePixel[]>>({
    FACEBOOK: editable(facebook),
    TIKTOK: editable(tiktok),
  });
  const [state, setState] = useState<TrackingPixelState>({});
  const [pending, startTransition] = useTransition();
  const pixels = configs[platform];
  const details = platformDetails[platform];
  const Icon = details.icon;
  const duplicates = useMemo(() => {
    const normalized = pixels.map((pixel) =>
      platform === "TIKTOK"
        ? pixel.pixelId.trim().toUpperCase()
        : pixel.pixelId.trim(),
    );
    return normalized.some(
      (pixelId, index) =>
        pixelId.length > 0 && normalized.indexOf(pixelId) !== index,
    );
  }, [pixels, platform]);

  function updatePixel(
    clientKey: string,
    update: Partial<Pick<EditablePixel, "pixelId" | "isActive">>,
  ) {
    setConfigs((current) => ({
      ...current,
      [platform]: current[platform].map((pixel) =>
        pixel.clientKey === clientKey ? { ...pixel, ...update } : pixel,
      ),
    }));
  }

  function addPixel() {
    setConfigs((current) => ({
      ...current,
      [platform]: [
        ...current[platform],
        {
          id: "",
          clientKey: globalThis.crypto.randomUUID(),
          pixelId: "",
          isActive: true,
        },
      ],
    }));
  }

  function removePixel(clientKey: string) {
    setConfigs((current) => ({
      ...current,
      [platform]: current[platform].filter(
        (pixel) => pixel.clientKey !== clientKey,
      ),
    }));
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const next = await saveTrackingPixelsAction({}, formData);
      setState(next);
      if (next.pixels && next.platform) {
        setConfigs((current) => ({
          ...current,
          [next.platform as Platform]: editable(next.pixels ?? []),
        }));
      }
      if (next.success) toast.success(next.success);
      if (next.error) toast.error(next.error);
    });
  }

  return (
    <div className="space-y-6">
      <div
        className="bg-muted grid grid-cols-2 gap-1 rounded-2xl p-1"
        role="tablist"
        aria-label="Plateformes de suivi"
      >
        {(Object.keys(platformDetails) as Platform[]).map((value) => {
          const TabIcon = platformDetails[value].icon;
          const active = platform === value;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPlatform(value)}
              className={cn(
                "flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition",
                active
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <TabIcon className="size-4" />
              {platformDetails[value].label}
            </button>
          );
        })}
      </div>

      <Card>
        <CardContent className="space-y-6 pt-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-2xl",
                  details.accent,
                )}
              >
                <Icon className="size-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold">
                  {details.label}
                </h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  {details.description}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="bg-muted rounded-full px-3 py-1.5">
                {pixels.length} configuré{pixels.length === 1 ? "" : "s"}
              </span>
              <span className="bg-primary/10 text-primary rounded-full px-3 py-1.5">
                {pixels.filter((pixel) => pixel.isActive).length} actif
                {pixels.filter((pixel) => pixel.isActive).length === 1
                  ? ""
                  : "s"}
              </span>
            </div>
          </div>

          <div className="border-secondary bg-secondary/45 flex gap-3 rounded-2xl border p-4">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <p className="text-secondary-foreground text-sm leading-6">
              L’utilisation de plusieurs pixels peut ralentir le chargement du
              site. N’activez que les identifiants nécessaires à vos campagnes.
            </p>
          </div>

          <form onSubmit={submit} className="space-y-5">
            <input type="hidden" name="platform" value={platform} />
            <input
              type="hidden"
              name="pixels"
              value={JSON.stringify(
                pixels.map(({ id, pixelId, isActive }) => ({
                  ...(id ? { id } : {}),
                  pixelId,
                  isActive,
                })),
              )}
            />

            {state.platform === platform && state.error && (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/10 text-destructive rounded-xl border p-3 text-sm"
              >
                {state.error}
              </div>
            )}
            {duplicates && (
              <div
                role="alert"
                className="border-destructive/30 bg-destructive/10 text-destructive rounded-xl border p-3 text-sm"
              >
                Chaque identifiant ne peut être ajouté qu’une seule fois.
              </div>
            )}

            {pixels.length === 0 ? (
              <div className="rounded-2xl border border-dashed px-6 py-12 text-center">
                <Icon className="text-muted-foreground mx-auto size-8" />
                <p className="mt-4 font-semibold">Aucun pixel configuré</p>
                <p className="text-muted-foreground mx-auto mt-1 max-w-md text-sm">
                  Ajoutez un identifiant pour commencer à mesurer les événements
                  de la boutique après le consentement des visiteurs.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pixels.map((pixel, index) => (
                  <div
                    key={pixel.clientKey}
                    className="bg-muted/35 grid gap-4 rounded-2xl border p-4 md:grid-cols-[1fr_auto_auto] md:items-end"
                  >
                    <div className="space-y-2">
                      <Label htmlFor={`${platform}-${pixel.clientKey}`}>
                        Identifiant de suivi {index + 1}
                      </Label>
                      <Input
                        id={`${platform}-${pixel.clientKey}`}
                        value={pixel.pixelId}
                        onChange={(event) =>
                          updatePixel(pixel.clientKey, {
                            pixelId: event.target.value,
                          })
                        }
                        placeholder={details.placeholder}
                        autoComplete="off"
                        spellCheck={false}
                        required
                      />
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={pixel.isActive}
                      aria-label={`${pixel.isActive ? "Désactiver" : "Activer"} le pixel ${index + 1}`}
                      onClick={() =>
                        updatePixel(pixel.clientKey, {
                          isActive: !pixel.isActive,
                        })
                      }
                      className="flex h-11 items-center gap-3 rounded-xl border px-3 text-sm font-medium"
                    >
                      <span
                        className={cn(
                          "relative h-6 w-11 rounded-full transition",
                          pixel.isActive
                            ? "bg-primary"
                            : "bg-muted-foreground/35",
                        )}
                      >
                        <span
                          className={cn(
                            "absolute top-1 size-4 rounded-full bg-white shadow-sm transition-all",
                            pixel.isActive ? "left-6" : "left-1",
                          )}
                        />
                      </span>
                      {pixel.isActive ? "Activé" : "Désactivé"}
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Supprimer le pixel ${index + 1}`}
                      onClick={() => removePixel(pixel.clientKey)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={addPixel}
                disabled={pixels.length >= 10 || pending}
              >
                <Plus className="size-4" />
                Ajouter un identifiant de suivi
              </Button>
              <Button type="submit" disabled={pending || duplicates}>
                {pending && <LoaderCircle className="size-4 animate-spin" />}
                {pending ? "Enregistrement…" : "Sauvegarder"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
