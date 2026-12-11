import { describe, expect, it } from "vitest";
import { loginSchema } from "@/validators/auth";

describe("login validation", () => {
  it("normalizes valid email addresses", () => {
    expect(
      loginSchema.parse({
        email: " ADMIN@EXAMPLE.MA ",
        password: "password123",
      }).email,
    ).toBe("admin@example.ma");
  });

  it("rejects malformed credentials", () => {
    expect(
      loginSchema.safeParse({ email: "invalid", password: "short" }).success,
    ).toBe(false);
  });
});
