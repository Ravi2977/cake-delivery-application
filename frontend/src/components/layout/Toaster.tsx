"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useUiStore } from "@/store/ui.store";

/** Small confirmation messages ("Added to cart") shown above everything else. */
export function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            initial={{ opacity: 0, y: -24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            onClick={() => dismiss(t.id)}
            className={`pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full px-5 py-3 text-left text-sm font-semibold text-white shadow-lift ${t.type === "error" ? "bg-red-600" : "bg-secondary"}`}
          >
            {t.type === "error" ? <CircleAlert className="size-5 shrink-0" /> : <CircleCheck className="size-5 shrink-0 text-emerald-300" />}
            {t.message}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
