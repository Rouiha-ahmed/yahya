import { db } from "@/server/db";
import {
  deleteStoredMedia,
  mediaFilenameFromUrl,
} from "@/server/media/storage";

function equivalentMediaUrls(url: string) {
  const filename = mediaFilenameFromUrl(url);
  if (!filename) return [];
  return [
    `/api/media/${filename}`,
    `/uploads/products/${filename}`,
    `/uploads/categories/${filename}`,
  ];
}

export async function countMediaReferences(url: string) {
  const urls = equivalentMediaUrls(url);
  if (!urls.length) return 0;
  const [products, categories, banners, settings] = await Promise.all([
    db.productImage.count({ where: { url: { in: urls } } }),
    db.category.count({ where: { imageUrl: { in: urls } } }),
    db.banner.count({ where: { imageUrl: { in: urls } } }),
    db.storeSettings.count({ where: { logoUrl: { in: urls } } }),
  ]);
  return products + categories + banners + settings;
}

export async function deleteMediaIfUnreferenced(url: string) {
  if (!mediaFilenameFromUrl(url)) return { deleted: false, referenced: false };
  if ((await countMediaReferences(url)) > 0) {
    return { deleted: false, referenced: true };
  }
  return { deleted: await deleteStoredMedia(url), referenced: false };
}
