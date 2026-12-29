"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { useCartStore } from "@/store/cart.store";
import { formatPrice } from "@/lib/utils";
import { SmartImage } from "@/components/ui/SmartImage";
import { CakePreview } from "@/components/cake/CakePreview";
import type { CartItem } from "@/types";

/** One row of the cart - used by both the cart drawer and the cart page. */
export function CartLine({ item, editableMessage = false }: { item: CartItem; editableMessage?: boolean }) {
  const { setQty, remove, setCakeMessage } = useCartStore();

  return (
    <div className="flex gap-3 py-4">
      <div className="size-20 shrink-0 overflow-hidden rounded-2xl border border-line bg-cream">
        {item.type === "custom" ? <CakePreview look={item.look} compact className="size-full" /> : <SmartImage src={item.image} alt={item.name} className="size-full object-cover" />}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {item.type === "product" ? (
              <Link href={`/products/${item.slug}`} className="line-clamp-2 leading-snug font-semibold text-secondary hover:text-primary">
                {item.name}
              </Link>
            ) : (
              <p className="leading-snug font-semibold text-secondary">{item.name}</p>
            )}
            <p className="text-sm text-muted">{item.variantLabel}</p>
          </div>
          <button onClick={() => remove(item.key)} className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${item.name}`}>
            <Trash2 className="size-4" />
          </button>
        </div>

        {item.type === "custom" && <p className="mt-1 line-clamp-2 text-xs text-muted">{item.summary.map((s) => s.name).join(" · ")}</p>}

        {editableMessage && item.type === "product" && item.allowCakeMessage ? (
          <input className="input mt-2 !py-2 !text-sm" maxLength={40} placeholder="Message on cake (optional)" value={item.cakeMessage || ""} onChange={(e) => setCakeMessage(item.key, e.target.value)} aria-label="Message on cake" />
        ) : (
          item.cakeMessage && <p className="mt-1 font-script text-lg leading-tight text-primary">&ldquo;{item.cakeMessage}&rdquo;</p>
        )}

        <div className="mt-2 flex items-center justify-between">
          {item.type === "product" ? (
            <div className="flex items-center rounded-full border border-line bg-surface">
              <button className="grid size-8 place-items-center rounded-full text-secondary hover:bg-primary/10" onClick={() => setQty(item.key, item.qty - 1)} aria-label="Decrease quantity">
                <Minus className="size-3.5" />
              </button>
              <span className="w-7 text-center text-sm font-bold" aria-live="polite">{item.qty}</span>
              <button className="grid size-8 place-items-center rounded-full text-secondary hover:bg-primary/10" onClick={() => setQty(item.key, item.qty + 1)} aria-label="Increase quantity">
                <Plus className="size-3.5" />
              </button>
            </div>
          ) : (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">Custom design</span>
          )}
          <span className="font-bold text-secondary">{formatPrice(item.price * item.qty)}</span>
        </div>
      </div>
    </div>
  );
}
