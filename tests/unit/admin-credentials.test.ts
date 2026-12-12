import { describe, expect, it } from "vitest";
import { adminCredentialsSchema } from "@/server/env-schema";

describe("production administrator credential validation", () => {
  it("normalizes a valid administrator email and name", () => {
    const credentials = adminCredentialsSchema.parse({
      SEED_ADMIN_EMAIL: " ADMIN@EXAMPLE.MA ",
      SEED_ADMIN_PASSWORD: "Strong-production-password-42!",
      SEED_ADMIN_NAME: "  Production Administrator  ",
    });

    expect(credentials.SEED_ADMIN_EMAIL).toBe("admin@example.ma");
    expect(credentials.SEED_ADMIN_NAME).toBe("Production Administrator");
  });

  it("accepts a long mixed-case alphanumeric password", () => {
    expect(
      adminCredentialsSchema.safeParse({
        SEED_ADMIN_EMAIL: "admin@example.ma",
        SEED_ADMIN_PASSWORD: "LongRandomPasswordValue42",
        SEED_ADMIN_NAME: "Production Administrator",
      }).success,
    ).toBe(true);
  });

  it.each([
    "short!A1",
    "all-lowercase-password-42!",
    "ALL-UPPERCASE-PASSWORD-42!",
    "Password-without-number!",
    "PasswordNoSpec42",
  ])("rejects a weak password without exposing it", (password) => {
    const result = adminCredentialsSchema.safeParse({
      SEED_ADMIN_EMAIL: "admin@example.ma",
      SEED_ADMIN_PASSWORD: password,
      SEED_ADMIN_NAME: "Production Administrator",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(JSON.stringify(result.error.issues)).not.toContain(password);
    }
  });
});
