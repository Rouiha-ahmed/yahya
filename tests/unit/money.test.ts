import { describe, expect, it } from "vitest";
import { formatMoney } from "@/lib/utils";

describe("money formatting", () => {
  it("formats integer centimes without floating point storage", () => {
    const formatted = formatMoney(12_345);
    expect(formatted).toContain("123,45");
    expect(formatted).toContain("MAD");
  });
});
