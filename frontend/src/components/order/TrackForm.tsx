"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, LoaderCircle, Search, Zap } from "lucide-react";
import { orderService } from "@/services";
import { errorMessage, formatDate, formatPrice } from "@/lib/utils";
import type { TrackResult } from "@/types";
import { StatusTimeline } from "./StatusTimeline";

/** Track an order with its number and phone - no login needed. */
export function TrackForm() {
  const [orderNo, setOrderNo] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<TrackResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Pre-fill the order number when arriving from a link such as /track?orderNo=CK...
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("orderNo");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL only exists in the browser
    if (fromUrl) setOrderNo(fromUrl.toUpperCase());
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      setResult(await orderService.track(orderNo.trim().toUpperCase(), phone.trim()));
    } catch (err) {
      setError(errorMessage(err));
    }
    setLoading(false);
  };

  const closed = result && (result.status === "cancelled" || result.status === "rejected");

  return (
    <div className="mx-auto max-w-2xl">
      <form onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-6">
        <div>
          <label className="label" htmlFor="track-order">Order number</label>
          <input id="track-order" className="input uppercase placeholder:normal-case" placeholder="e.g. CK2611211234" value={orderNo} onChange={(e) => setOrderNo(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="track-phone">Phone number</label>
          <input id="track-phone" className="input" type="tel" inputMode="tel" placeholder="Used when ordering" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        </div>
        <button className="btn btn-primary" disabled={loading}>{loading ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />} Track</button>
      </form>

      <div aria-live="polite">
        {error && <p className="mt-4 rounded-2xl bg-red-50 p-4 font-medium text-red-700" role="alert">{error}</p>}
        <AnimatePresence>
          {result && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="card mt-5 p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold tracking-wide text-muted uppercase">Order</p>
                  <h2 className="font-sans text-2xl font-bold text-secondary">{result.orderNo}</h2>
                </div>
                <div className="flex items-center gap-2">
                  {result.isUrgent && <span className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-sm font-bold text-secondary"><Zap className="size-3.5 fill-current" /> Urgent</span>}
                  <span className={`rounded-full px-4 py-1.5 text-sm font-bold ${closed ? "bg-red-100 text-red-700" : "bg-primary/10 text-primary"}`}>{result.statusLabel}</span>
                </div>
              </div>

              <div className="my-7"><StatusTimeline status={result.status} fulfilment={result.fulfilment} /></div>

              <p className="flex items-center gap-2 text-secondary"><CalendarDays className="size-5 text-primary" /> {result.fulfilment === "pickup" ? "Pickup" : "Delivery"} on <strong>{formatDate(result.slot.date)}</strong>, {result.slot.label}</p>
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {result.items.map((item, i) => (
                  <li key={i} className="flex justify-between gap-3 py-2.5 text-secondary"><span>{item.name} <span className="text-muted">{item.variantLabel}</span></span><span className="font-semibold">&times; {item.qty}</span></li>
                ))}
              </ul>
              <p className="mt-2 flex justify-between border-t border-dashed border-line pt-3 text-lg font-bold text-secondary"><span>Total</span><span>{formatPrice(result.total)}</span></p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
