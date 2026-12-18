import { PrismaPg } from "@prisma/adapter-pg";

function databaseSchema(databaseUrl: string) {
  try {
    return new URL(databaseUrl).searchParams.get("schema")?.trim() || undefined;
  } catch {
    return undefined;
  }
}

export function createPrismaPgAdapter(databaseUrl: string) {
  const schema = databaseSchema(databaseUrl);
  return new PrismaPg(
    { connectionString: databaseUrl },
    schema ? { schema } : undefined,
  );
}
