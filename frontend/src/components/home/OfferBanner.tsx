"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Copy, Tag } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { SmartImage } from "@/components/ui/SmartImage";
import { useCartStore } from "@/store/cart.store";
import type { HomeSection } from "@/types";

/** Promotional strip with an optional coupon code the customer can copy (it is also pre-applied to their cart). */
export function OfferBanner({ section }: { section: HomeSection }) {
  const { couponCode, buttonText, buttonLink, image } = section.data;
  const setCoupon = useCartStore((s) => s.setCoupon);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!couponCode) return;
    setCoupon(couponCode);
    await navigator.clipboard?.writeText(couponCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <section className="section">
      <Reveal from="scale" className="container-page">
        <div className="relative overflow-hidden rounded-[2rem] bg-linear-to-br from-secondary to-[#2c1917] px-6 py-10 text-white sm:px-10 md:py-14">
          <div className="pointer-events-none absolute -top-20 -right-16 size-72 rounded-full bg-primary/40 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/4 size-64 rounded-full bg-accent/30 blur-3xl" />
          <div className="relative grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
            <div className="text-center md:text-left">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-widest text-accent uppercase">
                <Tag className="size-3.5" /> Special offer
              </span>
              <h2 className="text-3xl font-semibold text-white md:text-4xl">{section.title}</h2>
              {section.subtitle && <p className="mt-2 text-white/75 md:text-lg">{section.subtitle}</p>}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 md:justify-start">
                {couponCode && (
                  <button onClick={copy} className="group flex items-center gap-3 rounded-full border-2 border-dashed border-accent/70 py-2 pr-4 pl-5 font-mono text-lg font-bold tracking-widest text-accent transition-colors hover:bg-accent/10" aria-label={`Copy coupon code ${couponCode}`}>
                    {couponCode}
                    <span className="grid size-8 place-items-center rounded-full bg-accent text-secondary">{copied ? <Check className="size-4" /> : <Copy className="size-4" />}</span>
                  </button>
                )}
                {buttonText && (
                  <Link href={buttonLink || "/products"} className="btn btn-primary group">
                    {buttonText} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                )}
              </div>
              <p className="mt-3 h-5 text-sm text-accent" aria-live="polite">{copied && "Code copied - it will be applied at checkout."}</p>
            </div>
            {image && (
              <div className="mx-auto hidden w-full max-w-xs md:block">
                <SmartImage src={image} alt="" className="aspect-square w-full animate-float rounded-3xl object-cover shadow-lift" />
              </div>
            )}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
