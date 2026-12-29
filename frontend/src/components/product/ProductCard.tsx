"use client";

import Link from "next/link";
import { Plus, Star } from "lucide-react";
import { useCartStore } from "@/store/cart.store";
import { useUiStore } from "@/store/ui.store";
import { formatPrice } from "@/lib/utils";
import { SmartImage } from "@/components/ui/SmartImage";
import type { Product } from "@/types";

/** Green "eggless" / brown "contains egg" mark, as printed on Indian food packs. */
export function DietMark({ dietary, className = "" }: { dietary: Product["dietary"]; className?: string }) {
  const eggless = dietary === "eggless";
  return (
    <span className={`grid size-5 place-items-center rounded-[5px] border-2 bg-white ${eggless ? "border-veg" : "border-amber-700"} ${className}`} title={eggless ? "Eggless" : "Contains egg"} aria-label={eggless ? "Eggless" : "Contains egg"}>
      <span className={`size-2 rounded-full ${eggless ? "bg-veg" : "bg-amber-700"}`} />
    </span>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const addProduct = useCartStore((s) => s.addProduct);
  const toast = useUiStore((s) => s.toast);
  const first = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const multiple = product.variants.length > 1;
  const off = first?.mrp && first.mrp > first.price ? Math.round(((first.mrp - first.price) / first.mrp) * 100) : 0;

  const quickAdd = () => {
    addProduct(product, first);
    toast(`${product.name} added to cart`);
  };

  return (
    <article className="group card relative flex h-full flex-col overflow-hidden transition-all duration-500 ease-spring hover:-translate-y-1.5 hover:shadow-lift">
      <Link href={`/products/${product.slug}`} className="relative block aspect-square overflow-hidden bg-cream" aria-label={product.name}>
        <SmartImage src={product.images[0]} alt={product.name} className="size-full object-cover transition-transform duration-700 ease-spring group-hover:scale-110" />
        <div className="absolute top-2.5 left-2.5 flex flex-col items-start gap-1.5">
          {product.isBestseller && <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold tracking-wide text-secondary uppercase shadow-sm">Bestseller</span>}
          {off >= 5 && <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">{off}% off</span>}
        </div>
        <DietMark dietary={product.dietary} className="absolute top-2.5 right-2.5" />
        {!product.inStock && <span className="absolute inset-0 grid place-items-center bg-white/70 font-bold text-secondary">Sold out</span>}
      </Link>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        {product.ratingCount > 0 && (
          <div className="mb-1 flex items-center gap-1 text-xs font-semibold text-muted">
            <Star className="size-3.5 fill-accent text-accent" /> {product.ratingAvg.toFixed(1)} <span className="font-normal">({product.ratingCount})</span>
          </div>
        )}
        <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold sm:text-base">
          <Link href={`/products/${product.slug}`} className="transition-colors hover:text-primary">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-1 hidden text-sm text-muted sm:block">{product.shortDescription}</p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="leading-tight">
            {multiple && <span className="block text-[11px] text-muted">from</span>}
            <span className="text-lg font-bold text-secondary">{formatPrice(product.minPrice)}</span>
            {!multiple && off > 0 && <span className="ml-1.5 text-xs text-muted line-through">{formatPrice(first.mrp!)}</span>}
          </div>
          {product.inStock &&
            (multiple || product.allowCakeMessage ? (
              <Link href={`/products/${product.slug}`} className="btn btn-outline btn-sm !px-3.5">
                Options
              </Link>
            ) : (
              <button onClick={quickAdd} className="btn btn-primary btn-sm !px-3.5" aria-label={`Add ${product.name} to cart`}>
                <Plus className="size-4" /> Add
              </button>
            ))}
        </div>
      </div>
    </article>
  );
}
