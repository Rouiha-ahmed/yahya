import { describe, expect, it } from "vitest";
import {
  ALLOWED_ORDER_TRANSITIONS,
  canTransition,
} from "@/features/orders/status-machine";

describe("order status state machine", () => {
  it("allows only the defined forward operational transitions", () => {
    expect(canTransition("PENDING", "CONFIRMED")).toBe(true);
    expect(canTransition("CONFIRMED", "PROCESSING")).toBe(true);
    expect(canTransition("PROCESSING", "SHIPPED")).toBe(true);
    expect(canTransition("SHIPPED", "DELIVERED")).toBe(true);
  });

  it("rejects repeated and backward transitions", () => {
    expect(canTransition("PENDING", "PENDING")).toBe(false);
    expect(canTransition("SHIPPED", "PROCESSING")).toBe(false);
    expect(canTransition("DELIVERED", "SHIPPED")).toBe(false);
    expect(ALLOWED_ORDER_TRANSITIONS.CANCELLED).toEqual([]);
    expect(ALLOWED_ORDER_TRANSITIONS.RETURNED).toEqual([]);
  });

  it("supports cancellation before shipment and returns after shipment", () => {
    expect(canTransition("PENDING", "CANCELLED")).toBe(true);
    expect(canTransition("PROCESSING", "CANCELLED")).toBe(true);
    expect(canTransition("SHIPPED", "CANCELLED")).toBe(false);
    expect(canTransition("SHIPPED", "RETURNED")).toBe(true);
    expect(canTransition("DELIVERED", "RETURNED")).toBe(true);
  });
});
