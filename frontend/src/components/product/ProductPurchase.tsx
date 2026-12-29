"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Minus, Plus, ShoppingBag, Zap } from "lucide-react";
import { useCartStore } from "@/store/cart.store";
import { useUiStore } from "@/store/ui.store";
import { formatPrice } from "@/lib/utils";
import type { Product } from "@/types";

/** Size picker, quantity, cake message and the add-to-cart buttons on a product page. */
export function ProductPurchase({ product }: { product: Product }) {
  const router = useRouter();
  const addProduct = useCartStore((s) => s.addProduct);
  const openCart = useUiStore((s) => s.openCart);
  const [variantId, setVariantId] = useState((product.variants.find((v) => v.stock > 0) ?? product.variants[0])._id);
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState("");

  const variant = product.variants.find((v) => v._id === variantId) ?? product.variants[0];
  const soldOut = variant.stock <= 0;
  const maxQty = Math.min(20, variant.stock);
  const off = variant.mrp && variant.mrp > variant.price ? Math.round(((variant.mrp - variant.price) / variant.mrp) * 100) : 0;

  const add = (buyNow: boolean) => {
    addProduct(product, variant, qty, message.trim() || undefined);
    if (buyNow) return router.push("/checkout");
    openCart(); // the cart drawer itself confirms that the item was added
  };

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-3">
        <motion.span key={variant.price} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="font-display text-4xl font-semibold text-secondary">
          {formatPrice(variant.price)}
        </motion.span>
        {off > 0 && (
          <>
            <span className="text-lg text-muted line-through">{formatPrice(variant.mrp!)}</span>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-sm font-bold text-primary">{off}% off</span>
          </>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">Inclusive of all taxes</p>

      <fieldset className="mt-6">
        <legend className="label">Choose size</legend>
        <div className="flex flex-wrap gap-2">
          {product.variants.map((v) => {
            const selected = v._id === variantId;
            return (
              <button
                key={v._id}
                type="button"
                disabled={v.stock <= 0}
                onClick={() => { setVariantId(v._id); setQty(1); }}
                aria-pressed={selected}
                className={`rounded-2xl border-2 px-4 py-2.5 text-left transition-all ${selected ? "border-primary bg-primary/8 shadow-soft" : "border-line bg-surface hover:border-primary/50"} ${v.stock <= 0 ? "opacity-45" : ""}`}
              >
                <span className="block font-semibold text-secondary">{v.label}</span>
                <span className="block text-sm text-muted">{v.stock <= 0 ? "Sold out" : formatPrice(v.price)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {product.allowCakeMessage && (
        <div className="mt-5">
          <label className="label" htmlFor="cake-message">
            Message on cake <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="cake-message" className="input" maxLength={40} placeholder="e.g. Happy Birthday Riya" value={message} onChange={(e) => setMessage(e.target.value)} />
          <p className="mt-1 text-right text-xs text-muted">{message.length}/40</p>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-full border-2 border-line bg-surface">
          <button className="grid size-11 place-items-center rounded-full text-secondary hover:bg-primary/10 disabled:opacity-30" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease quantity">
            <Minus className="size-4" />
          </button>
          <span className="w-8 text-center font-bold" aria-live="polite">{qty}</span>
          <button className="grid size-11 place-items-center rounded-full text-secondary hover:bg-primary/10 disabled:opacity-30" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label="Increase quantity">
            <Plus className="size-4" />
          </button>
        </div>
        {!soldOut && variant.stock <= 5 && <span className="text-sm font-semibold text-amber-700">Only {variant.stock} left</span>}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <button className="btn btn-primary" disabled={soldOut} onClick={() => add(false)}>
          <ShoppingBag className="size-4" /> {soldOut ? "Sold out" : `Add to cart · ${formatPrice(variant.price * qty)}`}
        </button>
        <button className="btn btn-dark" disabled={soldOut} onClick={() => add(true)}>
          <Zap className="size-4" /> Buy now
        </button>
      </div>
    </div>
  );
}
