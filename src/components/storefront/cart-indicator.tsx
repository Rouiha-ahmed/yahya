"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCartStore } from "@/stores/cart-store";

export function CartIndicator() {
  const count = useCartStore((state) =>
    state.items.reduce((total, item) => total + item.quantity, 0),
  );
  return (
    <Link
      href="/cart"
      className="relative inline-flex size-10 items-center justify-center"
      aria-label={`Panier, ${count} article(s)`}
    >
      <ShoppingBag className="size-5" />
      {count > 0 && (
        <span className="bg-primary text-primary-foreground absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full text-[10px] font-bold">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
