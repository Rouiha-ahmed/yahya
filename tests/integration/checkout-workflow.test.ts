import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  calculateQuote,
  CheckoutError,
  createOrder,
} from "@/features/orders/checkout-service";
import { db } from "@/server/db";

const suffix = randomUUID().slice(0, 8);
const city = `Test City ${suffix}`;
const phone = `+2126${String(Date.now()).slice(-8)}`;
let productId = "";
const orderIds: string[] = [];

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  "checkout database workflow",
  () => {
    beforeAll(async () => {
      const maximum = await db.product.aggregate({ _max: { sortOrder: true } });
      const product = await db.product.create({
        data: {
          name: `Checkout Test ${suffix}`,
          slug: `checkout-test-${suffix}`,
          sku: `CHECKOUT-${suffix}`,
          description: "Temporary integration-test product",
          regularPrice: 12_500,
          salePrice: 10_000,
          purchaseCost: 6_000,
          stockQuantity: 5,
          sortOrder: (maximum._max.sortOrder ?? -1) + 1,
          status: "ACTIVE",
        },
      });
      productId = product.id;
      await db.shippingZone.create({
        data: {
          code: `TEST-${suffix}`,
          city,
          deliveryFeeAmount: 3_000,
          estimatedMinDays: 1,
          estimatedMaxDays: 2,
          isActive: true,
        },
      });
    });

    afterAll(async () => {
      if (orderIds.length)
        await db.order.deleteMany({ where: { id: { in: orderIds } } });
      await db.customer.deleteMany({ where: { phone } });
      await db.shippingZone.deleteMany({ where: { city } });
      if (productId) await db.product.deleteMany({ where: { id: productId } });
      await db.$disconnect();
    });

    it("prices from PostgreSQL and applies the configured shipping zone", async () => {
      const quote = await calculateQuote({
        city,
        items: [{ productId, quantity: 2 }],
      });
      expect(quote.subtotal).toBe(20_000);
      expect(quote.shippingFee).toBe(3_000);
      expect(quote.total).toBe(23_000);
      expect(quote.items[0]?.unitPrice).toBe(10_000);
    });

    it("creates one order for repeated use of an idempotency key", async () => {
      const idempotencyKey = randomUUID();
      const input = {
        idempotencyKey,
        fullName: "Client Workflow Test",
        phone,
        address: "10 rue du workflow de test",
        city,
        items: [{ productId, quantity: 2 }],
      };
      const first = await createOrder(input);
      const second = await createOrder(input);
      orderIds.push(first.id);

      expect(second).toEqual(first);
      expect(await db.order.count({ where: { idempotencyKey } })).toBe(1);
      const reservation = await db.stockReservation.findFirstOrThrow({
        where: { orderItem: { orderId: first.id } },
      });
      expect(reservation.status).toBe("ACTIVE");
      expect(reservation.quantity).toBe(2);
      expect(
        (await db.product.findUniqueOrThrow({ where: { id: productId } }))
          .stockQuantity,
      ).toBe(5);
    });

    it("prevents a later cart from overselling actively reserved stock", async () => {
      await expect(
        calculateQuote({ city, items: [{ productId, quantity: 4 }] }),
      ).rejects.toMatchObject<Partial<CheckoutError>>({
        code: "INSUFFICIENT_STOCK",
      });
    });
  },
);
