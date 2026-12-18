import { randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import {
  normalizeMoroccanPhone,
  type CheckoutInput,
  type QuoteInput,
} from "@/validators/checkout";

type DbClient = typeof db | Prisma.TransactionClient;

export class CheckoutError extends Error {
  constructor(
    message: string,
    public readonly code = "CHECKOUT_INVALID",
  ) {
    super(message);
  }
}

export type QuoteResult = {
  items: Array<{
    productId: string;
    variantId?: string;
    name: string;
    variantName?: string;
    sku: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    purchaseCost: number | null;
    categoryId: string | null;
    categoryIds: string[];
  }>;
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
  couponId?: string;
  couponCode?: string;
};

export async function calculateQuote(
  input: QuoteInput,
  client: DbClient = db,
): Promise<QuoteResult> {
  const combined = new Map<
    string,
    { productId: string; variantId?: string; quantity: number }
  >();
  for (const item of input.items) {
    const key = `${item.productId}:${item.variantId ?? "base"}`;
    const current = combined.get(key);
    combined.set(key, {
      ...item,
      quantity: (current?.quantity ?? 0) + item.quantity,
    });
  }
  const requested = [...combined.values()];
  const products = await client.product.findMany({
    where: {
      id: { in: requested.map((item) => item.productId) },
      status: "ACTIVE",
    },
    include: {
      variants: { where: { isActive: true } },
      categories: { select: { categoryId: true } },
    },
  });
  const productMap = new Map(products.map((product) => [product.id, product]));
  const lines: QuoteResult["items"] = [];

  for (const item of requested) {
    const product = productMap.get(item.productId);
    if (!product)
      throw new CheckoutError(
        "Un produit n’est plus disponible.",
        "PRODUCT_UNAVAILABLE",
      );
    const variant = item.variantId
      ? product.variants.find((entry) => entry.id === item.variantId)
      : undefined;
    if (product.variants.length > 0 && !variant)
      throw new CheckoutError(
        `Choisissez une variante pour ${product.name}.`,
        "VARIANT_REQUIRED",
      );
    if (item.variantId && !variant)
      throw new CheckoutError(
        `La variante de ${product.name} n’est plus disponible.`,
        "VARIANT_UNAVAILABLE",
      );
    const reserved = await client.stockReservation.aggregate({
      where: {
        productId: product.id,
        variantId: variant?.id ?? null,
        status: "ACTIVE",
      },
      _sum: { quantity: true },
    });
    const stock = variant?.stockQuantity ?? product.stockQuantity;
    const available = stock - (reserved._sum.quantity ?? 0);
    if (item.quantity > available)
      throw new CheckoutError(
        `Stock insuffisant pour ${product.name}. Disponible : ${Math.max(0, available)}.`,
        "INSUFFICIENT_STOCK",
      );
    const unitPrice =
      variant?.salePrice ??
      variant?.regularPrice ??
      product.salePrice ??
      product.regularPrice;
    lines.push({
      productId: product.id,
      variantId: variant?.id,
      name: product.name,
      variantName: variant?.name,
      sku: variant?.sku ?? product.sku,
      unitPrice,
      quantity: item.quantity,
      lineTotal: unitPrice * item.quantity,
      purchaseCost: variant?.purchaseCost ?? product.purchaseCost,
      categoryId: product.categoryId,
      categoryIds:
        product.categories?.map((category) => category.categoryId) ??
        (product.categoryId ? [product.categoryId] : []),
    });
  }

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  let shippingFee = 0;
  if (input.city) {
    const zone = await client.shippingZone.findFirst({
      where: {
        isActive: true,
        OR: [
          { code: input.city },
          { city: { equals: input.city, mode: "insensitive" } },
        ],
      },
    });
    if (!zone)
      throw new CheckoutError(
        "Cette ville n’est pas desservie actuellement.",
        "SHIPPING_UNAVAILABLE",
      );
    shippingFee =
      zone.freeShippingThreshold && subtotal >= zone.freeShippingThreshold
        ? 0
        : zone.deliveryFeeAmount;
  }

  let discount = 0;
  let couponId: string | undefined;
  let couponCode: string | undefined;
  if (input.couponCode) {
    const now = new Date();
    const coupon = await client.coupon.findFirst({
      where: {
        code: input.couponCode.trim().toUpperCase(),
        isActive: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ expiresAt: null }, { expiresAt: { gte: now } }] },
        ],
      },
      include: {
        products: true,
        categories: true,
        _count: { select: { usages: true } },
      },
    });
    if (
      !coupon ||
      (coupon.usageLimit !== null && coupon._count.usages >= coupon.usageLimit)
    )
      throw new CheckoutError(
        "Ce code promotionnel est invalide ou expiré.",
        "COUPON_INVALID",
      );
    if (coupon.minimumOrderAmount && subtotal < coupon.minimumOrderAmount)
      throw new CheckoutError(
        "Le montant minimum de ce coupon n’est pas atteint.",
        "COUPON_MINIMUM",
      );
    const productIds = new Set(
      coupon.products.map((target) => target.productId),
    );
    const categoryIds = new Set(
      coupon.categories.map((target) => target.categoryId),
    );
    const restricted = productIds.size > 0 || categoryIds.size > 0;
    const eligibleSubtotal = lines
      .filter(
        (line) =>
          !restricted ||
          productIds.has(line.productId) ||
          line.categoryIds.some((categoryId) => categoryIds.has(categoryId)),
      )
      .reduce((sum, line) => sum + line.lineTotal, 0);
    if (eligibleSubtotal <= 0)
      throw new CheckoutError(
        "Ce coupon ne s’applique pas aux produits du panier.",
        "COUPON_NOT_APPLICABLE",
      );
    if (coupon.type === "PERCENTAGE")
      discount = Math.floor((eligibleSubtotal * coupon.value) / 100);
    if (coupon.type === "FIXED_AMOUNT")
      discount = Math.min(eligibleSubtotal, coupon.value);
    if (coupon.type === "FREE_SHIPPING") shippingFee = 0;
    if (coupon.maximumDiscount)
      discount = Math.min(discount, coupon.maximumDiscount);
    couponId = coupon.id;
    couponCode = coupon.code;
  }
  return {
    items: lines,
    subtotal,
    shippingFee,
    discount,
    total: subtotal + shippingFee - discount,
    couponId,
    couponCode,
  };
}

function orderReference() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `AT-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function createOrder(input: CheckoutInput) {
  const existing = await db.order.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { id: true, reference: true, totalAmount: true, currency: true },
  });
  if (existing) return existing;
  const phone = normalizeMoroccanPhone(input.phone);

  try {
    return await db.$transaction(
      async (tx) => {
        const duplicate = await tx.order.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          select: {
            id: true,
            reference: true,
            totalAmount: true,
            currency: true,
          },
        });
        if (duplicate) return duplicate;
        const quote = await calculateQuote(input, tx);
        const customer = await tx.customer.upsert({
          where: { phone },
          update: { fullName: input.fullName },
          create: { fullName: input.fullName, phone },
        });
        const estimatedProfit = quote.items.reduce(
          (sum, item) =>
            sum +
            (item.unitPrice - (item.purchaseCost ?? item.unitPrice)) *
              item.quantity,
          0,
        );
        const order = await tx.order.create({
          data: {
            reference: orderReference(),
            idempotencyKey: input.idempotencyKey,
            customerId: customer.id,
            customerName: input.fullName,
            phone,
            city: input.city,
            deliveryAddress: input.address,
            customerNotes: input.notes || null,
            subtotalAmount: quote.subtotal,
            shippingFeeAmount: quote.shippingFee,
            discountAmount: quote.discount,
            totalAmount: quote.total,
            estimatedProfitAmount: estimatedProfit,
            couponId: quote.couponId,
            couponCode: quote.couponCode,
            paymentMethod: "CASH_ON_DELIVERY",
          },
        });
        for (const line of quote.items) {
          const item = await tx.orderItem.create({
            data: {
              orderId: order.id,
              productId: line.productId,
              variantId: line.variantId,
              productNameSnapshot: line.name,
              variantNameSnapshot: line.variantName,
              skuSnapshot: line.sku,
              unitPriceAmount: line.unitPrice,
              purchaseCostAmount: line.purchaseCost,
              quantity: line.quantity,
              lineTotalAmount: line.lineTotal,
            },
          });
          await tx.stockReservation.create({
            data: {
              orderItemId: item.id,
              productId: line.productId,
              variantId: line.variantId,
              quantity: line.quantity,
              status: "ACTIVE",
              expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            },
          });
        }
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            toStatus: "PENDING",
            note: "Commande créée depuis la boutique",
          },
        });
        if (quote.couponId)
          await tx.couponUsage.create({
            data: {
              couponId: quote.couponId,
              orderId: order.id,
              customerId: customer.id,
              phone,
              discountAmount: quote.discount,
            },
          });
        return {
          id: order.id,
          reference: order.reference,
          totalAmount: order.totalAmount,
          currency: order.currency,
        };
      },
      { isolationLevel: "Serializable", maxWait: 5_000, timeout: 15_000 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const duplicate = await db.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: {
          id: true,
          reference: true,
          totalAmount: true,
          currency: true,
        },
      });
      if (duplicate) return duplicate;
    }
    throw error;
  }
}
