import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/server/auth/password";

describe("password hashing", () => {
  it("stores a one-way hash and verifies only the correct password", async () => {
    const password = "a-long-development-password";
    const passwordHash = await hashPassword(password);
    expect(passwordHash).not.toContain(password);
    await expect(verifyPassword(password, passwordHash)).resolves.toBe(true);
    await expect(
      verifyPassword("incorrect-password", passwordHash),
    ).resolves.toBe(false);
  }, 20_000);
});
