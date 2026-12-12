import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, HEAD } from "@/app/api/media/[filename]/route";
import { GET as LEGACY_GET } from "@/app/uploads/[scope]/[filename]/route";
import {
  deleteStoredMedia,
  isSafeMediaFilename,
  MAX_IMAGE_BYTES,
  MediaValidationError,
  mediaFilenameFromUrl,
  mediaRootDirectory,
  normalizeUploadedImage,
  storeUploadedImage,
} from "@/server/media/storage";

let temporaryVolume = "";
let previousMountPath: string | undefined;

async function validPng() {
  return sharp({
    create: {
      width: 4,
      height: 3,
      channels: 4,
      background: { r: 20, g: 120, b: 90, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
}

beforeEach(async () => {
  temporaryVolume = await mkdtemp(join(tmpdir(), "glow-media-test-"));
  previousMountPath = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  process.env.RAILWAY_VOLUME_MOUNT_PATH = temporaryVolume;
});

afterEach(async () => {
  if (previousMountPath === undefined) {
    delete process.env.RAILWAY_VOLUME_MOUNT_PATH;
  } else {
    process.env.RAILWAY_VOLUME_MOUNT_PATH = previousMountPath;
  }
  await rm(temporaryVolume, { recursive: true, force: true });
});

describe("persistent media storage", () => {
  it("uses the Railway volume with a non-public local fallback", () => {
    expect(mediaRootDirectory({ RAILWAY_VOLUME_MOUNT_PATH: "/data" })).toBe(
      "/data/uploads",
    );
    expect(mediaRootDirectory({}, "/app")).toBe("/app/.data/uploads");
  });

  it("validates, normalizes, stores, and deletes an uploaded image", async () => {
    const stored = await storeUploadedImage(await validPng(), "products");

    expect(stored.url).toMatch(/^\/api\/media\/products-.+\.png$/);
    expect(stored.contentType).toBe("image/png");
    expect(stored.width).toBe(4);
    expect(stored.height).toBe(3);
    const bytes = await readFile(
      join(temporaryVolume, "uploads", stored.filename),
    );
    await expect(sharp(bytes).metadata()).resolves.toMatchObject({
      format: "png",
      width: 4,
      height: 3,
    });
    await expect(deleteStoredMedia(stored.url)).resolves.toBe(true);
    await expect(deleteStoredMedia(stored.url)).resolves.toBe(false);
  });

  it("rejects fake images, oversized files, and unsafe filenames", async () => {
    await expect(
      normalizeUploadedImage(Buffer.from("<script>alert(1)</script>")),
    ).rejects.toBeInstanceOf(MediaValidationError);
    await expect(
      normalizeUploadedImage(Buffer.alloc(MAX_IMAGE_BYTES + 1)),
    ).rejects.toBeInstanceOf(MediaValidationError);
    expect(isSafeMediaFilename("../secret.png")).toBe(false);
    expect(isSafeMediaFilename("payload.svg")).toBe(false);
    expect(mediaFilenameFromUrl("/api/media/../../secret.png")).toBeNull();
  });
});

describe("public media route", () => {
  it("serves stored images with immutable caching and the correct type", async () => {
    const stored = await storeUploadedImage(await validPng(), "categories");
    const context = { params: Promise.resolve({ filename: stored.filename }) };

    const response = await GET(
      new Request(`https://shop.example/api/media/${stored.filename}`),
      context,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);

    const head = await HEAD(
      new Request(`https://shop.example/api/media/${stored.filename}`),
      context,
    );
    expect(head.status).toBe(200);
    expect((await head.arrayBuffer()).byteLength).toBe(0);
  });

  it("returns a non-cacheable 404 for missing or unsafe media", async () => {
    const missing = await GET(
      new Request("https://shop.example/api/media/missing.jpg"),
      { params: Promise.resolve({ filename: "missing.jpg" }) },
    );
    expect(missing.status).toBe(404);
    expect(missing.headers.get("cache-control")).toBe("no-store");

    const traversal = await GET(
      new Request("https://shop.example/api/media/secret.png"),
      { params: Promise.resolve({ filename: "../secret.png" }) },
    );
    expect(traversal.status).toBe(404);
  });

  it("serves legacy database URLs from a migrated volume directory", async () => {
    const filename = "legacy-product.png";
    const directory = join(temporaryVolume, "uploads", "products");
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, filename), await validPng());

    const response = await LEGACY_GET(
      new Request(`https://shop.example/uploads/products/${filename}`),
      {
        params: Promise.resolve({ scope: "products", filename }),
      },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
  });
});
