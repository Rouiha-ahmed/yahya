import { z } from "zod";

export const cartItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1).optional(),
  quantity: z.number().int().min(1).max(99),
});

export const quoteSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(50),
  city: z.string().trim().max(120).optional(),
  couponCode: z.string().trim().max(50).optional(),
});

export const checkoutSchema = quoteSchema.extend({
  idempotencyKey: z.uuid(),
  fullName: z.string().trim().min(3).max(150),
  phone: z.string().trim().min(9).max(20),
  address: z.string().trim().min(8).max(500),
  notes: z.string().trim().max(1000).optional(),
  city: z.string().trim().min(2).max(120),
});

export function normalizeMoroccanPhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (/^0[67]\d{8}$/.test(digits)) return `+212${digits.slice(1)}`;
  if (/^212[67]\d{8}$/.test(digits)) return `+${digits}`;
  throw new Error("Numéro marocain invalide (06, 07 ou +212)");
}

export type QuoteInput = z.infer<typeof quoteSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;
