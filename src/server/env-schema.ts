import { z } from "zod";

const optionalValue = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim().length === 0
        ? undefined
        : value,
    schema.optional(),
  );

export const adminCredentialsSchema = z.object({
  SEED_ADMIN_EMAIL: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("SEED_ADMIN_EMAIL must be a valid email address")),
  SEED_ADMIN_PASSWORD: z
    .string()
    .min(12, "SEED_ADMIN_PASSWORD must contain at least 12 characters")
    .regex(/[a-z]/, "SEED_ADMIN_PASSWORD must contain a lowercase letter")
    .regex(/[A-Z]/, "SEED_ADMIN_PASSWORD must contain an uppercase letter")
    .regex(/[0-9]/, "SEED_ADMIN_PASSWORD must contain a number")
    .refine(
      (password) => /[^A-Za-z0-9]/.test(password) || password.length >= 20,
      "SEED_ADMIN_PASSWORD must contain a special character or be at least 20 characters long",
    )
    .refine(
      (password) => Buffer.byteLength(password, "utf8") <= 72,
      "SEED_ADMIN_PASSWORD must not exceed 72 UTF-8 bytes",
    ),
  SEED_ADMIN_NAME: z
    .string()
    .trim()
    .min(2, "SEED_ADMIN_NAME must contain at least 2 characters")
    .max(100, "SEED_ADMIN_NAME must not exceed 100 characters"),
});

export const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  NEXTAUTH_SECRET: optionalValue(
    z.string().min(32, "NEXTAUTH_SECRET must contain at least 32 characters"),
  ),
  NEXTAUTH_URL: optionalValue(
    z
      .url("NEXTAUTH_URL must be a valid URL")
      .refine(
        (url) => url.startsWith("https://") || url.startsWith("http://"),
        "NEXTAUTH_URL must use http or https",
      ),
  ),
});

export const adminSeedEnvSchema = serverEnvSchema
  .pick({ DATABASE_URL: true })
  .extend(adminCredentialsSchema.shape);

export type AdminCredentials = z.infer<typeof adminCredentialsSchema>;

export function readAdminCredentials(
  source: NodeJS.ProcessEnv = process.env,
): AdminCredentials {
  return adminCredentialsSchema.parse({
    SEED_ADMIN_EMAIL: source.SEED_ADMIN_EMAIL,
    SEED_ADMIN_PASSWORD: source.SEED_ADMIN_PASSWORD,
    SEED_ADMIN_NAME: source.SEED_ADMIN_NAME,
  });
}

export function readAdminSeedEnvironment(
  source: NodeJS.ProcessEnv = process.env,
) {
  return adminSeedEnvSchema.parse({
    DATABASE_URL: source.DATABASE_URL,
    SEED_ADMIN_EMAIL: source.SEED_ADMIN_EMAIL,
    SEED_ADMIN_PASSWORD: source.SEED_ADMIN_PASSWORD,
    SEED_ADMIN_NAME: source.SEED_ADMIN_NAME,
  });
}
