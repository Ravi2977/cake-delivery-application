"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SmartImage } from "@/components/ui/SmartImage";

/** Main photo with thumbnails. */
export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const list = images.length ? images : [""];
  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-[2rem] border border-line bg-surface shadow-soft">
        <AnimatePresence mode="wait">
          <motion.div key={index} initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="size-full">
            <SmartImage src={list[index]} alt={name} className="size-full object-cover" priority />
          </motion.div>
        </AnimatePresence>
      </div>
      {list.length > 1 && (
        <div className="mt-3 flex gap-2.5 overflow-x-auto no-scrollbar">
          {list.map((image, i) => (
            <button key={image + i} onClick={() => setIndex(i)} className={`size-18 shrink-0 overflow-hidden rounded-2xl border-2 transition-all ${i === index ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"}`} aria-label={`Photo ${i + 1}`} aria-current={i === index}>
              <SmartImage src={image} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
