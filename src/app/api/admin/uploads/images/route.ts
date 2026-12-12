import { NextResponse } from "next/server";
import { authorizeApi } from "@/server/auth/api-guard";
import { PERMISSIONS } from "@/server/auth/permissions";
import { deleteMediaIfUnreferenced } from "@/server/media/cleanup";
import {
  MAX_IMAGE_BYTES,
  MediaValidationError,
  storeUploadedImage,
} from "@/server/media/storage";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!(await authorizeApi(PERMISSIONS.PRODUCTS_WRITE))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const requestedScope = new URL(request.url).searchParams.get("scope");
  const scope = requestedScope === "categories" ? "categories" : "products";
  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Fichier image manquant." },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      { error: "Utilisez une image JPG, PNG, WebP ou AVIF de 8 Mo maximum." },
      { status: 400 },
    );
  }

  try {
    const stored = await storeUploadedImage(
      Buffer.from(await file.arrayBuffer()),
      scope,
    );
    return NextResponse.json(stored, { status: 201 });
  } catch (error) {
    if (error instanceof MediaValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Image upload failed without exposing file contents.");
    return NextResponse.json(
      { error: "Impossible de stocker l’image." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  if (!(await authorizeApi(PERMISSIONS.PRODUCTS_WRITE))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url).searchParams.get("url")?.trim();
  if (!url) {
    return NextResponse.json(
      { error: "URL d’image manquante." },
      { status: 400 },
    );
  }

  try {
    const result = await deleteMediaIfUnreferenced(url);
    if (result.referenced) {
      return NextResponse.json(
        { error: "Cette image est encore utilisée." },
        { status: 409 },
      );
    }
    return NextResponse.json({ deleted: result.deleted });
  } catch (error) {
    if (error instanceof MediaValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Image deletion failed without exposing storage paths.");
    return NextResponse.json(
      { error: "Impossible de supprimer l’image." },
      { status: 500 },
    );
  }
}
