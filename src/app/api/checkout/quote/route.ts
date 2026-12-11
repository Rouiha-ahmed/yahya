import { NextResponse } from "next/server";
import { quoteSchema } from "@/validators/checkout";
import {
  calculateQuote,
  CheckoutError,
} from "@/features/orders/checkout-service";

export async function POST(request: Request) {
  const parsed = quoteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "Panier invalide." }, { status: 400 });
  try {
    return NextResponse.json(await calculateQuote(parsed.data));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof CheckoutError
            ? error.message
            : "Impossible de calculer le panier.",
      },
      { status: error instanceof CheckoutError ? 409 : 500 },
    );
  }
}
