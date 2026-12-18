import { z } from "zod";

export const shippingZoneSchema = z
  .object({
    city: z.string().trim().min(2, "Le nom de la ville est obligatoire."),
    cityAr: z.preprocess(
      (value) => (String(value ?? "").trim() ? value : undefined),
      z.string().trim().optional(),
    ),
    fee: z.coerce
      .number({ error: "Les frais de livraison sont invalides." })
      .min(0, "Les frais ne peuvent pas être négatifs."),
    freeThreshold: z.preprocess(
      (value) =>
        typeof value === "string" && value.trim() === "" ? undefined : value,
      z.coerce.number().min(0, "Le seuil ne peut pas être négatif.").optional(),
    ),
    minDays: z.coerce
      .number({ error: "Le délai minimum est invalide." })
      .int("Le délai minimum doit être un nombre entier.")
      .min(0, "Le délai minimum ne peut pas être négatif."),
    maxDays: z.coerce
      .number({ error: "Le délai maximum est invalide." })
      .int("Le délai maximum doit être un nombre entier.")
      .min(0, "Le délai maximum ne peut pas être négatif."),
    isActive: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.maxDays < value.minDays) {
      context.addIssue({
        code: "custom",
        path: ["maxDays"],
        message: "Le délai maximum doit être supérieur ou égal au minimum.",
      });
    }
  });
