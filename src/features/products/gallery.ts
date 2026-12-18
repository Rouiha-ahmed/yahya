export type ProductGalleryImage = {
  id: string;
  url: string;
  altText: string | null;
};

function isSupportedImageUrl(url: string) {
  if (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\"))
    return true;
  if (!/^https?:\/\//i.test(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeProductGalleryImages(
  images: readonly ProductGalleryImage[],
  productName: string,
): ProductGalleryImage[] {
  const seen = new Set<string>();
  const normalized = images.flatMap((image) => {
    const url = image.url.trim();
    if (!url || !isSupportedImageUrl(url) || seen.has(url)) return [];
    seen.add(url);
    return [{ ...image, url }];
  });

  return normalized.length
    ? normalized
    : [
        {
          id: "gallery-fallback",
          url: "/image-placeholder.svg",
          altText: `${productName} — image indisponible`,
        },
      ];
}

export function wrapGalleryIndex(index: number, imageCount: number) {
  if (imageCount <= 0) return 0;
  return ((index % imageCount) + imageCount) % imageCount;
}
