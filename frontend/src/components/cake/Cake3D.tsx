"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { Rotate3d } from "lucide-react";
import { createCakeScene, type CakeScene } from "@/lib/cake-scene";
import type { CakeLook } from "@/types";

interface Props {
  look: CakeLook;
  className?: string;
  /** Shown instead when the browser cannot do WebGL (very old phones, disabled graphics). */
  fallback: ReactNode;
}

/**
 * Interactive 3D cake for the builder. This file only connects React to the three.js
 * scene in `lib/cake-scene.ts`; it is loaded lazily so three.js never slows down other pages.
 */
export default function Cake3D({ look, className = "", fallback }: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const scene = useRef<CakeScene | null>(null);
  const latest = useRef(look);
  const reducedMotion = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const [touched, setTouched] = useState(false);

  // Rebuild only when the design really changes, not on every parent render.
  const key = JSON.stringify(look);
  useEffect(() => {
    latest.current = look;
    scene.current?.update(look);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the serialised `look`
  }, [key]);

  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    let created: CakeScene | null = null;
    let cancelled = false;
    const fontFamily = getComputedStyle(document.documentElement).getPropertyValue("--font-hand").trim() || "cursive";

    try {
      created = createCakeScene(element, { fontFamily, reducedMotion: Boolean(reducedMotion) });
      scene.current = created;
      created.update(latest.current);
      // The handwriting font may still be downloading; redraw the message once it is ready.
      document.fonts
        ?.load(`700 40px ${fontFamily}`)
        .then(() => !cancelled && latest.current.message && created?.update(latest.current))
        .catch(() => {});
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- WebGL support can only be detected in the browser
      setFailed(true);
    }

    return () => {
      cancelled = true;
      created?.dispose();
      scene.current = null;
    };
  }, [reducedMotion]);

  if (failed) return <>{fallback}</>;

  return (
    <div className={`relative ${className}`}>
      <div ref={holder} className="absolute inset-0" onPointerDown={() => setTouched(true)} />
      {!touched && (
        <span className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-secondary/75 px-3 py-1 text-xs font-semibold whitespace-nowrap text-white backdrop-blur-sm">
          <Rotate3d className="size-3.5" /> Drag to rotate
        </span>
      )}
    </div>
  );
}
