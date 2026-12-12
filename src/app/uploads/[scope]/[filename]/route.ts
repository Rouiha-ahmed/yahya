import { createMediaResponse } from "@/server/media/response";
import type { MediaScope } from "@/server/media/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LegacyMediaRouteContext = {
  params: Promise<{ scope: string; filename: string }>;
};

function mediaScope(scope: string): MediaScope | null {
  return scope === "products" || scope === "categories" ? scope : null;
}

export async function GET(_request: Request, context: LegacyMediaRouteContext) {
  const { scope, filename } = await context.params;
  const resolvedScope = mediaScope(scope);
  if (!resolvedScope) return new Response(null, { status: 404 });
  return createMediaResponse(filename, { scope: resolvedScope });
}

export async function HEAD(
  _request: Request,
  context: LegacyMediaRouteContext,
) {
  const { scope, filename } = await context.params;
  const resolvedScope = mediaScope(scope);
  if (!resolvedScope) return new Response(null, { status: 404 });
  return createMediaResponse(filename, { scope: resolvedScope, head: true });
}
