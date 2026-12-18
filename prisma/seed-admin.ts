import "dotenv/config";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  AdministratorInitializationError,
  initializeProductionAdministrator,
  type AdministratorInitializationClient,
} from "../src/server/admin/administrator-initialization";
import { hashPassword } from "../src/server/auth/password";
import { readAdminSeedEnvironment } from "../src/server/env-schema";
import { createPrismaPgAdapter } from "../src/server/prisma-pg";

function safeFailureMessage(error: unknown) {
  if (error instanceof z.ZodError) {
    return error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
  }
  if (error instanceof AdministratorInitializationError) return error.message;
  return "Initialization failed. Check the database connection, migrations, and Railway logs; no credentials were printed.";
}

async function main() {
  const environment = readAdminSeedEnvironment();
  const db = new PrismaClient({
    adapter: createPrismaPgAdapter(environment.DATABASE_URL),
  });

  try {
    const result = await initializeProductionAdministrator(
      db as unknown as AdministratorInitializationClient,
      environment,
      hashPassword,
    );

    if (result.status === "created") {
      console.info("Production SUPER_ADMIN account created and activated.");
      return;
    }

    if (!result.isActive) {
      throw new AdministratorInitializationError(
        "The existing SUPER_ADMIN account is inactive. It was not changed; reactivate it through an authorized administrative procedure.",
      );
    }

    console.info(
      "A SUPER_ADMIN account already exists. No account, role, activation status, or password was changed.",
    );
    console.info(
      "If its password is unavailable, use the separate documented db:admin:reset-password procedure.",
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    `Administrator initialization failed: ${safeFailureMessage(error)}`,
  );
  process.exitCode = 1;
});
