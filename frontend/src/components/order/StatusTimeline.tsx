"use client";

import { motion } from "framer-motion";
import { Bike, Check, ChefHat, CircleCheckBig, ClipboardCheck, PackageCheck, type LucideIcon } from "lucide-react";
import type { OrderStatus } from "@/types";

const STEPS: Record<"delivery" | "pickup", { status: OrderStatus; label: string; icon: LucideIcon }[]> = {
  delivery: [
    { status: "placed", label: "Order placed", icon: ClipboardCheck },
    { status: "confirmed", label: "Confirmed", icon: Check },
    { status: "baking", label: "Being prepared", icon: ChefHat },
    { status: "out_for_delivery", label: "Out for delivery", icon: Bike },
    { status: "delivered", label: "Delivered", icon: CircleCheckBig },
  ],
  pickup: [
    { status: "placed", label: "Order placed", icon: ClipboardCheck },
    { status: "confirmed", label: "Confirmed", icon: Check },
    { status: "baking", label: "Being prepared", icon: ChefHat },
    { status: "ready", label: "Ready for pickup", icon: PackageCheck },
    { status: "delivered", label: "Picked up", icon: CircleCheckBig },
  ],
};

// "ready" sits between baking and dispatch for delivery orders.
const RANK: Record<string, number> = { placed: 0, confirmed: 1, baking: 2, ready: 3, out_for_delivery: 3, delivered: 4 };

/** Progress tracker shown on the order and tracking pages. */
export function StatusTimeline({ status, fulfilment }: { status: OrderStatus; fulfilment: "delivery" | "pickup" }) {
  const steps = STEPS[fulfilment];
  const current = RANK[status] ?? -1;
  if (current < 0) return null;
  const progress = (current / (steps.length - 1)) * 100;

  return (
    <ol className="relative flex justify-between" aria-label="Order progress">
      <div className="absolute top-5 right-5 left-5 h-1 rounded-full bg-line" aria-hidden>
        <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      {steps.map((step, i) => {
        const done = i <= current;
        const active = i === current;
        const Icon = step.icon;
        return (
          <li key={step.status} className="relative flex w-14 flex-col items-center gap-2 text-center sm:w-20" aria-current={active ? "step" : undefined}>
            <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ delay: 0.12 * i, type: "spring", stiffness: 300, damping: 18 }} className={`relative grid size-10 place-items-center rounded-full border-2 ${done ? "border-primary bg-primary text-white" : "border-line bg-surface text-muted"}`}>
              {active && status !== "delivered" && <span className="absolute inset-0 animate-ping rounded-full bg-primary/40" />}
              <Icon className="relative size-5" />
            </motion.span>
            <span className={`text-[11px] leading-tight font-semibold sm:text-xs ${done ? "text-secondary" : "text-muted"}`}>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
