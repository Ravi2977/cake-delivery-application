"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Plus, ShoppingBag, WandSparkles } from "lucide-react";
import { catalogService } from "@/services";
import { selectSubtotal, useCartStore } from "@/store/cart.store";
import { useUiStore } from "@/store/ui.store";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatPrice } from "@/lib/utils";
import { SmartImage } from "@/components/ui/SmartImage";
import type { Product } from "@/types";
import { CartLine } from "./CartLine";

/** Full cart page: edit quantities and cake messages, add party extras, then go to checkout. */
export function CartView() {
  const hydrated = useHydrated();
  const items = useCartStore((s) => s.items);
  const subtotal = useCartStore(selectSubtotal);
  const addProduct = useCartStore((s) => s.addProduct);
  const toast = useUiStore((s) => s.toast);
  const [addons, setAddons] = useState<Product[]>([]);

  useEffect(() => {
    let cancelled = false;
    catalogService.getAddons().then((list) => !cancelled && setAddons(list)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!hydrated) return <div className="container-page py-10"><div className="skeleton h-80" /></div>;

  if (!items.length) {
    return (
      <div className="container-page grid min-h-[55vh] place-items-center py-16 text-center">
        <div>
          <span className="mx-auto grid size-24 place-items-center rounded-full bg-primary/10 text-primary"><ShoppingBag className="size-10" /></span>
          <h1 className="mt-5 text-3xl font-semibold">Your cart is empty</h1>
          <p className="mt-2 text-muted">Looks like you have not added anything yet.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/products" className="btn btn-primary">Start shopping</Link>
            <Link href="/build-your-cake" className="btn btn-outline"><WandSparkles className="size-4" /> Build your own cake</Link>
          </div>
        </div>
      </div>
    );
  }

  const inCart = new Set(items.map((i) => (i.type === "product" ? i.productId : "")));
  const suggestions = addons.filter((a) => !inCart.has(a._id) && a.inStock);

  return (
    <div className="container-page py-6 md:py-10">
      <h1 className="mb-6 text-3xl font-semibold md:text-4xl">Your cart</h1>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-5">
          <div className="card divide-y divide-line px-5">
            <AnimatePresence initial={false}>
              {items.map((item) => (
                <motion.div key={item.key} layout exit={{ opacity: 0, height: 0 }}>
                  <CartLine item={item} editableMessage />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {suggestions.length > 0 && (
            <section className="card p-5">
              <h2 className="mb-3 text-lg font-semibold">Make it a party</h2>
              <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 no-scrollbar">
                {suggestions.map((addon) => (
                  <div key={addon._id} className="flex w-56 shrink-0 items-center gap-3 rounded-2xl border border-line p-2.5">
                    <SmartImage src={addon.images[0]} alt={addon.name} className="size-14 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm leading-tight font-semibold text-secondary">{addon.name}</p>
                      <p className="text-sm font-bold text-primary">{formatPrice(addon.minPrice)}</p>
                    </div>
                    <button onClick={() => { addProduct(addon, addon.variants[0]); toast(`${addon.name} added`); }} className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-white transition-transform hover:scale-110" aria-label={`Add ${addon.name}`}>
                      <Plus className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="card h-fit p-6 lg:sticky lg:top-28">
          <h2 className="mb-4 text-xl font-semibold">Summary</h2>
          <div className="flex justify-between text-lg">
            <span className="text-muted">Subtotal</span>
            <span className="font-bold text-secondary">{formatPrice(subtotal)}</span>
          </div>
          <p className="mt-1 text-sm text-muted">Delivery, time slot and coupon are applied at checkout.</p>
          <Link href="/checkout" className="btn btn-primary btn-block mt-5">Proceed to checkout <ArrowRight className="size-4" /></Link>
          <Link href="/products" className="mt-3 block text-center text-sm font-semibold text-secondary hover:text-primary">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
