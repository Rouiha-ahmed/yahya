import "dotenv/config";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/client";
import { RoleName } from "../src/generated/prisma/enums";
import { hashPassword } from "../src/server/auth/password";
import { readAdminSeedEnvironment } from "../src/server/env-schema";
import { createPrismaPgAdapter } from "../src/server/prisma-pg";

class SafeResetError extends Error {}

function confirmationEmail() {
  const prefix = "--confirm-email=";
  const argument = process.argv
    .slice(2)
    .find((value) => value.startsWith(prefix));
  return argument?.slice(prefix.length).trim().toLowerCase();
}

function safeFailureMessage(error: unknown) {
  if (error instanceof z.ZodError) {
    return error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
  }
  if (error instanceof SafeResetError) return error.message;
  return "Password reset failed. Check the database connection, migrations, and Railway logs; no credentials were printed.";
}

async function main() {
  const environment = readAdminSeedEnvironment();
  if (confirmationEmail() !== environment.SEED_ADMIN_EMAIL) {
    throw new SafeResetError(
      "Refusing to reset the password. Pass --confirm-email with the exact SEED_ADMIN_EMAIL value.",
    );
  }

  const db = new PrismaClient({
    adapter: createPrismaPgAdapter(environment.DATABASE_URL),
  });

  try {
    const passwordHash = await hashPassword(environment.SEED_ADMIN_PASSWORD);
    await db.$transaction(
      async (transaction) => {
        const administrator = await transaction.user.findUnique({
          where: { email: environment.SEED_ADMIN_EMAIL },
          select: {
            id: true,
            isActive: true,
            roles: { select: { role: { select: { name: true } } } },
          },
        });
        if (
          !administrator?.roles.some(
            ({ role }) => role.name === RoleName.SUPER_ADMIN,
          )
        ) {
          throw new SafeResetError(
            "No SUPER_ADMIN account matches SEED_ADMIN_EMAIL. No account was changed.",
          );
        }
        if (!administrator.isActive) {
          throw new SafeResetError(
            "The SUPER_ADMIN account is inactive. The password was not changed; reactivate it through an authorized procedure first.",
          );
        }
        await transaction.user.update({
          where: { id: administrator.id },
          data: { passwordHash },
        });
      },
      { isolationLevel: "Serializable", maxWait: 10_000, timeout: 20_000 },
    );
    console.info("The existing SUPER_ADMIN password was reset successfully.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    `Administrator password reset failed: ${safeFailureMessage(error)}`,
  );
  process.exitCode = 1;
});
