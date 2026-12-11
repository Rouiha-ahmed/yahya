import { CartPage } from "@/components/storefront/cart-page";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function CartRoute() {
  const cities = await db.shippingZone.findMany({
    where: { isActive: true },
    select: { code: true, city: true, deliveryFeeAmount: true },
    orderBy: { city: "asc" },
  });
  return <CartPage cities={cities} />;
}
