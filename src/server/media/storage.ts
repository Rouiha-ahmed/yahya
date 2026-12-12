import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { basename, isAbsolute, join, resolve, sep } from "node:path";
import sharp, { type Metadata } from "sharp";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;
const SAFE_FILENAME =
  /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}\.(?:jpe?g|png|webp|avif)$/i;

export type MediaScope = "products" | "categories";
export type StoredImage = {
  filename: string;
  url: string;
  contentType: string;
  width: number;
  height: number;
  size: number;
};

type NormalizedImage = Omit<StoredImage, "filename" | "url"> & {
  extension: "jpg" | "png" | "webp" | "avif";
  data: Buffer;
};

export class MediaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaValidationError";
  }
}

export function mediaRootDirectory(
  environment: Record<string, string | undefined> = process.env,
  workingDirectory = process.cwd(),
) {
  const volumeMount = environment.RAILWAY_VOLUME_MOUNT_PATH?.trim();
  if (volumeMount && !isAbsolute(volumeMount)) {
    throw new Error("RAILWAY_VOLUME_MOUNT_PATH must be an absolute path.");
  }
  return join(volumeMount || join(workingDirectory, ".data"), "uploads");
}

export function isSafeMediaFilename(filename: string) {
  return (
    filename === basename(filename) &&
    !filename.includes("..") &&
    SAFE_FILENAME.test(filename)
  );
}

export function mediaFilenameFromUrl(url: string) {
  const match = url.match(
    /^\/(?:api\/media|uploads\/(?:products|categories))\/([^/?#]+)$/,
  );
  if (!match || !isSafeMediaFilename(match[1]!)) return null;
  return match[1]!;
}

export function contentTypeForFilename(filename: string) {
  const extension = filename.split(".").pop()?.toLowerCase();
  return (
    {
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
      avif: "image/avif",
    }[extension ?? ""] ?? null
  );
}

function ensureInsideRoot(root: string, candidate: string) {
  const resolvedRoot = resolve(root);
  const resolvedCandidate = resolve(candidate);
  if (
    resolvedCandidate !== resolvedRoot &&
    !resolvedCandidate.startsWith(`${resolvedRoot}${sep}`)
  ) {
    throw new MediaValidationError("Invalid media path.");
  }
  return resolvedCandidate;
}

export async function normalizeUploadedImage(
  input: Buffer,
): Promise<NormalizedImage> {
  if (input.length === 0 || input.length > MAX_IMAGE_BYTES) {
    throw new MediaValidationError(
      "Image files must be between 1 byte and 8 MB.",
    );
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(input, {
      failOn: "error",
      limitInputPixels: MAX_IMAGE_PIXELS,
    }).metadata();
  } catch {
    throw new MediaValidationError("The uploaded file is not a valid image.");
  }

  if (!metadata.width || !metadata.height) {
    throw new MediaValidationError(
      "The uploaded image has invalid dimensions.",
    );
  }

  const format =
    metadata.format === "heif" && metadata.compression === "av1"
      ? "avif"
      : metadata.format;
  if (
    !(["jpeg", "png", "webp", "avif"] as const).some((item) => item === format)
  ) {
    throw new MediaValidationError(
      "Only JPEG, PNG, WebP, and AVIF images are supported.",
    );
  }

  const pipeline = sharp(input, {
    failOn: "error",
    limitInputPixels: MAX_IMAGE_PIXELS,
  }).autoOrient();
  let data: Buffer;
  let extension: NormalizedImage["extension"];
  let contentType: string;
  try {
    switch (format) {
      case "jpeg":
        extension = "jpg";
        contentType = "image/jpeg";
        data = await pipeline.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
        break;
      case "png":
        extension = "png";
        contentType = "image/png";
        data = await pipeline.png({ compressionLevel: 9 }).toBuffer();
        break;
      case "webp":
        extension = "webp";
        contentType = "image/webp";
        data = await pipeline.webp({ quality: 90 }).toBuffer();
        break;
      case "avif":
        extension = "avif";
        contentType = "image/avif";
        data = await pipeline.avif({ quality: 70, effort: 4 }).toBuffer();
        break;
      default:
        throw new MediaValidationError("Unsupported image format.");
    }
  } catch (error) {
    if (error instanceof MediaValidationError) throw error;
    throw new MediaValidationError(
      "The uploaded image could not be processed.",
    );
  }

  if (data.length > MAX_IMAGE_BYTES) {
    throw new MediaValidationError("The processed image exceeds 8 MB.");
  }

  const oriented = metadata.autoOrient;
  return {
    extension,
    contentType,
    width: oriented.width,
    height: oriented.height,
    size: data.length,
    data,
  };
}

export async function storeUploadedImage(
  input: Buffer,
  scope: MediaScope,
  root = mediaRootDirectory(),
): Promise<StoredImage> {
  const image = await normalizeUploadedImage(input);
  await mkdir(root, { recursive: true, mode: 0o755 });
  const filename = `${scope}-${Date.now()}-${randomUUID()}.${image.extension}`;
  const destination = ensureInsideRoot(root, join(root, filename));
  await writeFile(destination, image.data, { flag: "wx", mode: 0o644 });
  return {
    filename,
    url: `/api/media/${filename}`,
    contentType: image.contentType,
    width: image.width,
    height: image.height,
    size: image.size,
  };
}

export async function readStoredMedia(
  filename: string,
  options: { scope?: MediaScope; root?: string } = {},
) {
  if (!isSafeMediaFilename(filename)) return null;
  const root = options.root ?? mediaRootDirectory();
  const candidates = [
    ensureInsideRoot(root, join(/* turbopackIgnore: true */ root, filename)),
  ];
  if (options.scope) {
    candidates.push(
      ensureInsideRoot(
        root,
        join(/* turbopackIgnore: true */ root, options.scope, filename),
      ),
      ensureInsideRoot(
        join(process.cwd(), "public", "uploads"),
        join(
          process.cwd(),
          "public",
          "uploads",
          options.scope,
          /* turbopackIgnore: true */ filename,
        ),
      ),
    );
  }

  for (const candidate of candidates) {
    try {
      return {
        data: await readFile(/* turbopackIgnore: true */ candidate),
        contentType: contentTypeForFilename(filename)!,
      };
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "ENOENT"
      )) {
        throw error;
      }
    }
  }
  return null;
}

export async function deleteStoredMedia(
  url: string,
  root = mediaRootDirectory(),
) {
  const filename = mediaFilenameFromUrl(url);
  if (!filename) throw new MediaValidationError("Invalid media URL.");
  const legacyScope = url.match(/^\/uploads\/(products|categories)\//)?.[1] as
    MediaScope | undefined;
  const candidates = [
    ensureInsideRoot(root, join(/* turbopackIgnore: true */ root, filename)),
  ];
  if (legacyScope) {
    candidates.push(
      ensureInsideRoot(
        root,
        join(/* turbopackIgnore: true */ root, legacyScope, filename),
      ),
    );
  }

  let deleted = false;
  for (const destination of candidates) {
    try {
      await unlink(destination);
      deleted = true;
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "ENOENT"
      )) {
        throw error;
      }
    }
  }
  return deleted;
}
