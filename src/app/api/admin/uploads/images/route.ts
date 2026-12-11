import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { authorizeApi } from "@/server/auth/api-guard";
import { PERMISSIONS } from "@/server/auth/permissions";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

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

  const extension = EXTENSIONS[file.type];
  if (!extension || file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "Utilisez une image JPG, PNG, WebP ou AVIF de 8 Mo maximum." },
      { status: 400 },
    );
  }

  const directory = join(process.cwd(), "public", "uploads", scope);
  await mkdir(directory, { recursive: true, mode: 0o755 });
  const filename = `${Date.now()}-${randomUUID()}.${extension}`;
  await writeFile(
    join(directory, filename),
    Buffer.from(await file.arrayBuffer()),
    {
      flag: "wx",
      mode: 0o644,
    },
  );

  return NextResponse.json(
    { url: `/uploads/${scope}/${filename}` },
    { status: 201 },
  );
}
