"use client";

import { useRef, useState } from "react";
import { ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ImageUploadField({
  initialUrls,
  name = "imageUrls",
  label = "Images du produit",
  multiple = true,
  scope = "products",
}: {
  initialUrls: string[];
  name?: string;
  label?: string;
  multiple?: boolean;
  scope?: "products" | "categories";
}) {
  const [urls, setUrls] = useState(initialUrls);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError(undefined);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.set("file", file);
        const response = await fetch(
          `/api/admin/uploads/images?scope=${scope}`,
          {
            method: "POST",
            body,
          },
        );
        const result = (await response.json()) as {
          url?: string;
          error?: string;
        };
        if (!response.ok || !result.url) {
          throw new Error(result.error ?? "Échec de l’import de l’image.");
        }
        uploaded.push(result.url);
      }
      setUrls((current) =>
        multiple ? [...current, ...uploaded] : uploaded.slice(-1),
      );
      if (fileRef.current) fileRef.current.value = "";
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Échec de l’import.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <Label htmlFor={`${name}-upload`}>{label}</Label>
      <input type="hidden" name={name} value={urls.join("\n")} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {urls.map((url, index) => (
          <div
            key={`${url}-${index}`}
            className="bg-muted relative aspect-square overflow-hidden rounded-xl border"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={`${label} ${index + 1}`}
              className="size-full object-cover"
            />
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="absolute top-2 right-2 size-8"
              aria-label={`Supprimer l’image ${index + 1}`}
              onClick={() =>
                setUrls((current) =>
                  current.filter((_, item) => item !== index),
                )
              }
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          ref={fileRef}
          id={`${name}-upload`}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple={multiple}
          disabled={uploading}
          onChange={(event) => void upload(event.target.files)}
        />
        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <ImagePlus className="size-4" />
          )}
          Importer
        </Button>
      </div>
      {error && <p className="text-destructive text-sm">{error}</p>}
      <p className="text-muted-foreground text-xs">
        JPG, PNG, WebP ou AVIF, 8 Mo maximum. Les fichiers sont conservés dans
        le stockage persistant du serveur.
      </p>
    </div>
  );
}
