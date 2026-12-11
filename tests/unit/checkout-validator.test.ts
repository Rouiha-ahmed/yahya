import { describe, expect, it } from "vitest";
import { checkoutSchema, normalizeMoroccanPhone } from "@/validators/checkout";

describe("checkout validation", () => {
  it("normalizes common Moroccan mobile formats", () => {
    expect(normalizeMoroccanPhone("06 12 34 56 78")).toBe("+212612345678");
    expect(normalizeMoroccanPhone("+212 7 12 34 56 78")).toBe("+212712345678");
  });

  it("rejects invalid Moroccan phone numbers", () => {
    expect(() => normalizeMoroccanPhone("0512345678")).toThrow(
      "Numéro marocain invalide",
    );
  });

  it("does not retain client-supplied price fields", () => {
    const parsed = checkoutSchema.parse({
      idempotencyKey: "c3548102-a296-46f2-8324-4d0271e3d132",
      fullName: "Client Test",
      phone: "0612345678",
      address: "10 rue de test",
      city: "Casablanca",
      items: [
        {
          productId: "product-1",
          quantity: 1,
          unitPrice: 1,
          lineTotal: 1,
        },
      ],
    });
    expect(parsed.items[0]).toEqual({ productId: "product-1", quantity: 1 });
  });
});
