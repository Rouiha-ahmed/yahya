import { readStoredMedia, type MediaScope } from "@/server/media/storage";

export async function createMediaResponse(
  filename: string,
  options: { scope?: MediaScope; head?: boolean } = {},
) {
  const media = await readStoredMedia(filename, { scope: options.scope });
  if (!media) {
    return new Response(null, {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return new Response(options.head ? null : new Uint8Array(media.data), {
    status: 200,
    headers: {
      "Content-Type": media.contentType,
      "Content-Length": String(media.data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Disposition": `inline; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
