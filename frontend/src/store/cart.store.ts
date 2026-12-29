"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartCustomItem, CartItem, CartProductItem, Product, Variant } from "@/types";

interface CartState {
  items: CartItem[];
  couponCode: string;
  addProduct: (product: Product, variant: Variant, qty?: number, cakeMessage?: string) => void;
  addCustomCake: (item: Omit<CartCustomItem, "key" | "type" | "qty">) => void;
  setQty: (key: string, qty: number) => void;
  setCakeMessage: (key: string, message: string) => void;
  remove: (key: string) => void;
  setCoupon: (code: string) => void;
  clear: () => void;
}

const MAX_QTY = 20;

/** Cart contents, saved in the browser so they survive a refresh. Prices are re-checked by the server at checkout. */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      couponCode: "",

      addProduct: (product, variant, qty = 1, cakeMessage) =>
        set((state) => {
          const key = `${product._id}:${variant._id}`;
          const existing = state.items.find((i) => i.key === key);
          if (existing) {
            return { items: state.items.map((i) => (i.key === key ? { ...i, qty: Math.min(MAX_QTY, i.qty + qty), cakeMessage: cakeMessage || i.cakeMessage } : i)) };
          }
          const item: CartProductItem = {
            key,
            type: "product",
            productId: product._id,
            variantId: variant._id,
            slug: product.slug,
            name: product.name,
            variantLabel: variant.label,
            image: product.images[0],
            price: variant.price,
            qty: Math.min(MAX_QTY, qty),
            allowCakeMessage: product.allowCakeMessage,
            cakeMessage,
          };
          return { items: [...state.items, item] };
        }),

      addCustomCake: (item) => set((state) => ({ items: [...state.items, { ...item, key: `custom:${Date.now()}`, type: "custom", qty: 1 }] })),

      setQty: (key, qty) =>
        set((state) => ({
          items: qty <= 0 ? state.items.filter((i) => i.key !== key) : state.items.map((i) => (i.key === key ? { ...i, qty: Math.min(MAX_QTY, qty) } : i)),
        })),

      setCakeMessage: (key, message) => set((state) => ({ items: state.items.map((i) => (i.key === key ? { ...i, cakeMessage: message } : i)) })),

      remove: (key) => set((state) => ({ items: state.items.filter((i) => i.key !== key) })),

      setCoupon: (couponCode) => set({ couponCode }),

      clear: () => set({ items: [], couponCode: "" }),
    }),
    { name: "bakery-cart", version: 1 },
  ),
);

// ---- Selectors ---------------------------------------------------------------
export const selectCount = (state: CartState) => state.items.reduce((sum, i) => sum + i.qty, 0);
export const selectSubtotal = (state: CartState) => state.items.reduce((sum, i) => sum + i.price * i.qty, 0);

/** Cart lines in the shape the API expects (`/orders/quote`, `/orders`). */
export const toApiItems = (items: CartItem[]) =>
  items.map((i) =>
    i.type === "custom"
      ? { type: "custom" as const, selections: i.selections, qty: i.qty, cakeMessage: i.cakeMessage || undefined, notes: i.notes || undefined, referenceImage: i.referenceImage || undefined }
      : { type: "product" as const, productId: i.productId, variantId: i.variantId, qty: i.qty, cakeMessage: i.cakeMessage || undefined },
  );
