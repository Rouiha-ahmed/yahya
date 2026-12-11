import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/server/db";
import { normalizeMoroccanPhone } from "@/validators/checkout";

const schema = z.object({
  reference: z.string().trim().min(5).max(50),
  phone: z.string().trim().min(9).max(20),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Informations invalides." },
      { status: 400 },
    );
  try {
    const phone = normalizeMoroccanPhone(parsed.data.phone);
    const order = await db.order.findFirst({
      where: { reference: parsed.data.reference.toUpperCase(), phone },
      select: {
        reference: true,
        status: true,
        paymentStatus: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!order)
      return NextResponse.json(
        { error: "Commande introuvable." },
        { status: 404 },
      );
    return NextResponse.json(order);
  } catch {
    return NextResponse.json(
      { error: "Numéro de téléphone invalide." },
      { status: 400 },
    );
  }
}
