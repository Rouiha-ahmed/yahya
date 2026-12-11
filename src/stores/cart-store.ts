"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartItem = {
  key: string;
  productId: string;
  variantId?: string;
  name: string;
  slug: string;
  sku: string;
  imageUrl?: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
  variantName?: string;
};
type CartState = {
  items: CartItem[];
  shippingCity: string;
  couponCode: string;
  addItem: (item: Omit<CartItem, "key">) => void;
  removeItem: (key: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  setShippingCity: (city: string) => void;
  setCouponCode: (code: string) => void;
  clear: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      shippingCity: "",
      couponCode: "",
      addItem: (item) =>
        set((state) => {
          const key = `${item.productId}:${item.variantId ?? "base"}`;
          const existing = state.items.find((entry) => entry.key === key);
          if (existing)
            return {
              items: state.items.map((entry) =>
                entry.key === key
                  ? {
                      ...entry,
                      quantity: Math.min(
                        entry.quantity + item.quantity,
                        item.maxStock,
                      ),
                    }
                  : entry,
              ),
            };
          return {
            items: [
              ...state.items,
              {
                ...item,
                key,
                quantity: Math.min(item.quantity, item.maxStock),
              },
            ],
          };
        }),
      removeItem: (key) =>
        set((state) => ({
          items: state.items.filter((item) => item.key !== key),
        })),
      setQuantity: (key, quantity) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.key === key
              ? {
                  ...item,
                  quantity: Math.max(1, Math.min(quantity, item.maxStock)),
                }
              : item,
          ),
        })),
      setShippingCity: (shippingCity) => set({ shippingCity }),
      setCouponCode: (couponCode) =>
        set({ couponCode: couponCode.trim().toUpperCase() }),
      clear: () => set({ items: [], shippingCity: "", couponCode: "" }),
    }),
    { name: "atlas-commerce-cart", version: 1 },
  ),
);
