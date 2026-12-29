"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { SmartImage } from "@/components/ui/SmartImage";
import type { HeroSlide } from "@/types";

const AUTOPLAY_MS = 6500;

const textIn = {
  hidden: { opacity: 0, y: 26 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.12 * i, duration: 0.7, ease: [0.22, 1, 0.36, 1] as const } }),
};

/** Full-width hero slider. Slides are edited in Admin > Landing Page > Hero slider. */
export function Hero({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  const total = slides.length;

  useEffect(() => {
    if (total < 2 || paused || reduce) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % total), AUTOPLAY_MS);
    return () => clearTimeout(timer);
  }, [index, total, paused, reduce]);

  if (!total) return null;
  const slide = slides[index % total];
  const go = (step: number) => setIndex((i) => (i + step + total) % total);

  return (
    <section className="relative overflow-hidden" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-roledescription="carousel">
      {/* Soft background shapes */}
      <div className="pointer-events-none absolute -top-32 -right-24 size-[28rem] rounded-full bg-primary/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-24 size-[26rem] rounded-full bg-accent/20 blur-3xl" />

      <div className="container-page relative grid min-h-[34rem] items-center gap-6 py-8 md:min-h-[38rem] md:grid-cols-2 md:gap-10 md:py-14">
        <AnimatePresence mode="wait">
          <motion.div key={`text-${index}`} initial="hidden" animate="show" exit={{ opacity: 0, y: -16, transition: { duration: 0.25 } }} className="order-2 text-center md:order-1 md:text-left">
            {slide.eyebrow && (
              <motion.span variants={textIn} custom={0} className="eyebrow mb-4 rounded-full bg-primary/10 px-4 py-1.5">
                <Sparkles className="size-3.5" /> {slide.eyebrow}
              </motion.span>
            )}
            <motion.h1 variants={textIn} custom={1} className="text-4xl font-semibold text-balance sm:text-5xl lg:text-6xl">
              {slide.title}
            </motion.h1>
            {slide.subtitle && (
              <motion.p variants={textIn} custom={2} className="mx-auto mt-4 max-w-lg text-lg text-pretty text-muted md:mx-0">
                {slide.subtitle}
              </motion.p>
            )}
            <motion.div variants={textIn} custom={3} className="mt-7 flex flex-wrap justify-center gap-3 md:justify-start">
              {slide.buttonText && (
                <Link href={slide.buttonLink || "/products"} className="btn btn-primary group">
                  {slide.buttonText} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </Link>
              )}
              {slide.secondaryText && (
                <Link href={slide.secondaryLink || "/build-your-cake"} className="btn btn-outline">
                  {slide.secondaryText}
                </Link>
              )}
            </motion.div>
          </motion.div>
        </AnimatePresence>

        <div className="relative order-1 mx-auto w-full max-w-[17rem] sm:max-w-sm md:order-2 md:max-w-md">
          <AnimatePresence mode="wait">
            <motion.div
              key={`img-${index}`}
              initial={{ opacity: 0, scale: 0.86, rotate: -5 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.92, rotate: 4, transition: { duration: 0.25 } }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
            >
              <div className="absolute inset-3 rounded-[42%_58%_55%_45%/48%_42%_58%_52%] bg-linear-to-br from-primary/25 to-accent/30 blur-xl" />
              <div className="relative aspect-square animate-float-slow overflow-hidden rounded-[42%_58%_55%_45%/48%_42%_58%_52%] border-[6px] border-white shadow-lift">
                <SmartImage src={slide.image} alt={slide.title || "Fresh from our bakery"} className="size-full object-cover" priority />
              </div>
            </motion.div>
          </AnimatePresence>
          {/* Floating badges */}
          <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.7 }} className="absolute top-4 -right-2 animate-float rounded-2xl bg-white px-3.5 py-2.5 text-sm font-bold text-secondary shadow-lift sm:-right-6">
            <span className="text-primary">100%</span> Handmade
          </motion.div>
          <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 }} className="absolute bottom-6 -left-2 animate-float rounded-2xl bg-white px-3.5 py-2.5 text-sm font-bold text-secondary shadow-lift [animation-delay:-3s] sm:-left-6">
            Baked <span className="text-primary">fresh</span> daily
          </motion.div>
        </div>
      </div>

      {total > 1 && (
        <div className="container-page relative flex items-center justify-center gap-4 pb-8 md:justify-start">
          <button onClick={() => go(-1)} className="grid size-10 place-items-center rounded-full border border-line bg-surface text-secondary transition-colors hover:border-primary hover:text-primary" aria-label="Previous slide">
            <ChevronLeft className="size-5" />
          </button>
          <div className="flex gap-2">
            {slides.map((_s, i) => (
              <button key={i} onClick={() => setIndex(i)} className={`h-2.5 rounded-full transition-all duration-500 ${i === index ? "w-8 bg-primary" : "w-2.5 bg-secondary/20 hover:bg-secondary/40"}`} aria-label={`Go to slide ${i + 1}`} aria-current={i === index} />
            ))}
          </div>
          <button onClick={() => go(1)} className="grid size-10 place-items-center rounded-full border border-line bg-surface text-secondary transition-colors hover:border-primary hover:text-primary" aria-label="Next slide">
            <ChevronRight className="size-5" />
          </button>
        </div>
      )}
    </section>
  );
}
