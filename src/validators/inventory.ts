import { z } from "zod";

export const inventoryAdjustmentKinds = [
  "ENTRY",
  "EXIT",
  "ADJUSTMENT",
  "RETURN",
  "DAMAGE",
] as const;

export const inventoryAdjustmentSchema = z
  .object({
    productId: z.string().trim().min(1, "Sélectionnez un produit."),
    variantId: z.preprocess(
      (value) => (String(value ?? "").trim() ? value : undefined),
      z.string().trim().optional(),
    ),
    kind: z.enum(inventoryAdjustmentKinds, {
      error: "Type d’ajustement invalide.",
    }),
    quantity: z.coerce
      .number({ error: "La quantité est invalide." })
      .int("La quantité doit être un nombre entier."),
    reason: z
      .string()
      .trim()
      .min(3, "Le motif doit contenir au moins 3 caractères.")
      .max(300, "Le motif est trop long."),
    reference: z.preprocess(
      (value) => (String(value ?? "").trim() ? value : undefined),
      z.string().trim().max(100, "La référence est trop longue.").optional(),
    ),
    idempotencyKey: z.string().uuid("Identifiant de soumission invalide."),
  })
  .superRefine((value, context) => {
    if (value.quantity === 0) {
      context.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "La quantité ne peut pas être nulle.",
      });
    }
    if (value.kind !== "ADJUSTMENT" && value.quantity < 0) {
      context.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Saisissez une quantité positive pour ce type de mouvement.",
      });
    }
  });

export const stockThresholdSchema = z.object({
  productId: z.string().trim().min(1),
  variantId: z.preprocess(
    (value) => (String(value ?? "").trim() ? value : undefined),
    z.string().trim().optional(),
  ),
  threshold: z.coerce
    .number({ error: "Le seuil est invalide." })
    .int("Le seuil doit être un nombre entier.")
    .min(0, "Le seuil ne peut pas être négatif.")
    .max(1_000_000, "Le seuil est trop élevé."),
});

export function inventoryDelta(
  kind: (typeof inventoryAdjustmentKinds)[number],
  quantity: number,
) {
  if (kind === "ENTRY" || kind === "RETURN") return Math.abs(quantity);
  if (kind === "EXIT" || kind === "DAMAGE") return -Math.abs(quantity);
  return quantity;
}
