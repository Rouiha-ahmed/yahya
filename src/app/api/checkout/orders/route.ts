import { NextResponse } from "next/server";
import { checkoutSchema } from "@/validators/checkout";
import { CheckoutError, createOrder } from "@/features/orders/checkout-service";

export async function POST(request: Request) {
  const parsed = checkoutSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success)
    return NextResponse.json(
      {
        error: "Informations de commande invalides.",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  try {
    return NextResponse.json(await createOrder(parsed.data), { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Impossible de créer la commande.";
    return NextResponse.json(
      {
        error:
          error instanceof CheckoutError
            ? message
            : "La commande n’a pas pu être enregistrée. Réessayez.",
      },
      { status: error instanceof CheckoutError ? 409 : 500 },
    );
  }
}
