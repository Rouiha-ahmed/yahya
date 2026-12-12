import { createMediaResponse } from "@/server/media/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type MediaRouteContext = { params: Promise<{ filename: string }> };

export async function GET(_request: Request, context: MediaRouteContext) {
  const { filename } = await context.params;
  return createMediaResponse(filename);
}

export async function HEAD(_request: Request, context: MediaRouteContext) {
  const { filename } = await context.params;
  return createMediaResponse(filename, { head: true });
}
