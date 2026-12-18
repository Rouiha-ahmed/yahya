import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/server/env";
import { createPrismaPgAdapter } from "@/server/prisma-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  return new PrismaClient({
    adapter: createPrismaPgAdapter(env.DATABASE_URL),
  });
}

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
