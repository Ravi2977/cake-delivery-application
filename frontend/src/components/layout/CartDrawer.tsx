"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ShoppingBag, X } from "lucide-react";
import { selectCount, selectSubtotal, useCartStore } from "@/store/cart.store";
import { useUiStore } from "@/store/ui.store";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatPrice } from "@/lib/utils";
import { CartLine } from "@/components/cart/CartLine";

/** Slide-in cart, opened from the header or after adding a product. */
export function CartDrawer() {
  const hydrated = useHydrated();
  const open = useUiStore((s) => s.cartOpen);
  const close = useUiStore((s) => s.closeCart);
  const items = useCartStore((s) => s.items);
  const count = useCartStore(selectCount);
  const subtotal = useCartStore(selectSubtotal);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return (
    <AnimatePresence>
      {open && hydrated && (
        <>
          <motion.div className="fixed inset-0 z-[60] bg-secondary/50 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.aside
            className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-md flex-col bg-cream shadow-lift"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 34 }}
            role="dialog"
            aria-modal="true"
            aria-label="Your cart"
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="text-xl font-semibold">
                Your cart {count > 0 && <span className="font-sans text-base font-medium text-muted">({count})</span>}
              </h2>
              <button onClick={close} className="grid size-10 place-items-center rounded-full hover:bg-secondary/5" aria-label="Close cart">
                <X className="size-5" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                <span className="grid size-20 place-items-center rounded-full bg-primary/10 text-primary">
                  <ShoppingBag className="size-9" />
                </span>
                <h3 className="text-xl font-semibold">Your cart is empty</h3>
                <p className="text-muted">Add something sweet to get started.</p>
                <Link href="/products" onClick={close} className="btn btn-primary mt-2">
                  Start shopping
                </Link>
              </div>
            ) : (
              <>
                <div className="flex-1 divide-y divide-line overflow-y-auto px-5">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <motion.div key={item.key} layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60, height: 0 }}>
                        <CartLine item={item} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
                <div className="border-t border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
                  <div className="mb-1 flex items-center justify-between text-lg">
                    <span className="font-medium text-muted">Subtotal</span>
                    <span className="font-bold text-secondary">{formatPrice(subtotal)}</span>
                  </div>
                  <p className="mb-4 text-sm text-muted">Delivery charges are calculated at checkout.</p>
                  <Link href="/checkout" onClick={close} className="btn btn-primary btn-block">
                    Checkout <ArrowRight className="size-4" />
                  </Link>
                  <Link href="/cart" onClick={close} className="mt-3 block text-center text-sm font-semibold text-secondary hover:text-primary">
                    View full cart
                  </Link>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
