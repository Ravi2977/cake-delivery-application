"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CalendarDays, CircleAlert, CircleX, Clock, CreditCard, Hourglass, LoaderCircle, MapPin, PartyPopper, Store, Zap } from "lucide-react";
import { ApiError } from "@/lib/api-client";
import { orderService } from "@/services";
import { useAuthStore } from "@/store/auth.store";
import { usePrefsStore, useUiStore } from "@/store/ui.store";
import { useHydrated } from "@/hooks/use-hydrated";
import { payForOrder } from "@/lib/razorpay";
import { errorMessage, formatDate, formatPrice } from "@/lib/utils";
import { SmartImage } from "@/components/ui/SmartImage";
import type { Order } from "@/types";
import { StatusTimeline } from "./StatusTimeline";

interface Props {
  orderNo: string;
  shop: { name: string; color: string; phone: string; onlinePayment: boolean };
}

/** Order confirmation / detail page for both guests (via access token) and logged-in customers. */
export function OrderView({ orderNo, shop }: Props) {
  const hydrated = useHydrated();
  const savedToken = usePrefsStore((s) => s.orderTokens[orderNo]);
  const rememberOrder = usePrefsStore((s) => s.rememberOrder);
  const authToken = useAuthStore((s) => s.token);
  const toast = useUiStore((s) => s.toast);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<{ message: string; forbidden?: boolean } | null>(null);
  const [busy, setBusy] = useState<"" | "pay" | "cancel">("");
  const [justPlaced, setJustPlaced] = useState(false);
  const [token, setToken] = useState<string | null>(null);

  const load = useCallback(
    async (accessToken: string | null) => {
      try {
        setOrder(await orderService.get(orderNo, accessToken));
        setError(null);
      } catch (err) {
        setError({ message: errorMessage(err), forbidden: err instanceof ApiError && err.status === 403 });
      }
    },
    [orderNo],
  );

  useEffect(() => {
    if (!hydrated) return;
    // Links in emails carry the access token as ?t=...; remember it so the order can be reopened later.
    const query = new URLSearchParams(window.location.search);
    const fromUrl = query.get("t");
    const accessToken = fromUrl || savedToken || null;
    if (fromUrl && fromUrl !== savedToken) rememberOrder(orderNo, fromUrl);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing with the URL, which only exists in the browser
    setToken(accessToken);
    setJustPlaced(query.get("placed") === "1");
    void load(accessToken);
  }, [hydrated, orderNo, savedToken, authToken, rememberOrder, load]);

  if (error) {
    return (
      <div className="container-page grid min-h-[50vh] place-items-center py-16 text-center">
        <div className="max-w-md">
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-amber-100 text-amber-700"><CircleAlert className="size-9" /></span>
          <h1 className="mt-5 text-3xl font-semibold">{error.forbidden ? "We could not open this order" : "Order not found"}</h1>
          <p className="mt-2 text-muted">{error.forbidden ? "Open it from the link in your confirmation email, login to your account, or track it with your phone number." : error.message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={`/track?orderNo=${orderNo}`} className="btn btn-primary">Track with phone number</Link>
            <Link href="/login" className="btn btn-outline">Login</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!order) return <div className="container-page space-y-4 py-10"><div className="skeleton h-40" /><div className="skeleton h-72" /></div>;

  const c = order.charges;
  const closed = order.status === "cancelled" || order.status === "rejected";
  const pm = order.payment;
  const isAdvance = pm.plan === "partial";
  const paid = pm.amountPaid ?? 0;
  const balance = pm.balanceDue ?? Math.max(0, c.total - paid);
  const laterWhen = order.fulfilment === "pickup" ? "pickup" : "delivery";
  const canPay = order.status === "pending_payment" && pm.method === "razorpay";
  // What the pay button collects now: the advance first, otherwise everything that is left.
  const dueNow = isAdvance && paid <= 0 ? (pm.advanceAmount ?? c.total) : balance;
  // Advance received, balance still open: it can be paid online any time before delivery.
  const canPayBalance = pm.status === "partially_paid" && balance > 0 && !closed && order.status !== "delivered" && shop.onlinePayment;
  // Message the baker left when approving a custom cake (e.g. why the price changed).
  const approvalNote = order.statusHistory.findLast((h) => h.note?.startsWith("Design approved."))?.note?.replace("Design approved.", "").trim();
  const canCancel = ["pending_approval", "pending_payment", "placed", "confirmed"].includes(order.status);

  const pay = async () => {
    setBusy("pay");
    try {
      const outcome = await payForOrder(order, token, { name: shop.name, color: shop.color });
      if (outcome.status === "paid") {
        setOrder(outcome.order);
        toast("Payment successful - thank you!");
      }
    } catch (err) {
      toast(errorMessage(err), "error");
      void load(token);
    }
    setBusy("");
  };

  const cancel = async () => {
    if (!window.confirm("Cancel this order?")) return;
    setBusy("cancel");
    try {
      setOrder(await orderService.cancel(order.orderNo, token));
      toast("Your order has been cancelled.");
    } catch (err) {
      toast(errorMessage(err), "error");
    }
    setBusy("");
  };

  return (
    <div className="container-page max-w-4xl py-6 md:py-10">
      {justPlaced && !closed && (
        <motion.div initial={{ opacity: 0, scale: 0.94, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} className="mb-6 overflow-hidden rounded-[2rem] bg-linear-to-br from-primary to-accent p-6 text-center text-white sm:p-8">
          <motion.span initial={{ rotate: -20, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ delay: 0.2, type: "spring", stiffness: 300, damping: 12 }} className="mx-auto grid size-16 place-items-center rounded-full bg-white/20"><PartyPopper className="size-8" /></motion.span>
          <h1 className="mt-3 text-3xl font-semibold text-white">{order.status === "pending_approval" ? "Design received!" : "Thank you for your order!"}</h1>
          <p className="mt-1 text-white/90">{order.status === "pending_approval" ? "Our baker will review your cake and confirm the price shortly." : "We have received your order and will start preparing it on time."}</p>
        </motion.div>
      )}

      <div className="card p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold tracking-wide text-muted uppercase">Order</p>
            <h2 className="font-sans text-2xl font-bold tracking-tight text-secondary sm:text-3xl">{order.orderNo}</h2>
            <p className="text-sm text-muted">Placed {formatDate(order.createdAt, true)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {order.isUrgent && <span className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-sm font-bold text-secondary"><Zap className="size-3.5 fill-current" /> Urgent</span>}
            <span className={`rounded-full px-4 py-1.5 text-sm font-bold ${closed ? "bg-red-100 text-red-700" : order.status === "delivered" ? "bg-veg/15 text-veg" : "bg-primary/10 text-primary"}`}>{order.statusLabel}</span>
          </div>
        </div>

        <div className="mt-7">
          {closed ? (
            <p className="flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-red-800"><CircleX className="mt-0.5 size-5 shrink-0" /> <span>This order was {order.status}.{pm.status === "refund_pending" ? " Your refund is being processed." : pm.status === "refunded" ? " Your payment has been refunded." : ""}</span></p>
          ) : order.status === "pending_approval" ? (
            <p className="flex items-start gap-3 rounded-2xl bg-accent/15 p-4 text-secondary"><Hourglass className="mt-0.5 size-5 shrink-0 text-primary" /> <span><strong className="block">Waiting for our baker&apos;s approval</strong>We are checking your design and reference photo. You will get an update as soon as the price is confirmed.</span></p>
          ) : canPay ? (
            <div className="flex flex-col items-start gap-3 rounded-2xl bg-accent/15 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-start gap-3 text-secondary"><CreditCard className="mt-0.5 size-5 shrink-0 text-primary" /> <span><strong className="block">{isAdvance ? "Advance payment pending" : "Payment pending"}</strong>{isAdvance ? `Pay an advance of ${formatPrice(dueNow)} to confirm this order. The remaining ${formatPrice(c.total - dueNow)} is paid on ${laterWhen}.` : `Complete your payment of ${formatPrice(dueNow)} to confirm this order.`}{approvalNote ? ` ${approvalNote}` : ""}</span></p>
              <button className="btn btn-primary shrink-0" onClick={pay} disabled={busy !== ""}>{busy === "pay" && <LoaderCircle className="size-4 animate-spin" />} Pay {formatPrice(dueNow)}</button>
            </div>
          ) : (
            <>
              {pm.status === "partially_paid" && balance > 0 && (
                <div className="mb-6 flex flex-col items-start gap-3 rounded-2xl bg-primary/8 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-start gap-3 text-secondary"><CreditCard className="mt-0.5 size-5 shrink-0 text-primary" /> <span><strong className="block">Advance of {formatPrice(paid)} received</strong>Balance {formatPrice(balance)} to be paid on {laterWhen} (cash or UPI){canPayBalance ? ", or pay it online now." : "."}</span></p>
                  {canPayBalance && <button className="btn btn-primary shrink-0" onClick={pay} disabled={busy !== ""}>{busy === "pay" && <LoaderCircle className="size-4 animate-spin" />} Pay balance {formatPrice(balance)}</button>}
                </div>
              )}
              <StatusTimeline status={order.status} fulfilment={order.fulfilment} />
            </>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-[1.5fr_1fr]">
        <div className="card p-5 sm:p-6">
          <h3 className="mb-2 text-lg font-semibold">Items</h3>
          <ul className="divide-y divide-line">
            {order.items.map((item, i) => (
              <li key={i} className="flex gap-3 py-3.5">
                <SmartImage src={item.image} alt={item.name} className="size-16 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="leading-snug font-semibold text-secondary">{item.name}</p>
                  <p className="text-sm text-muted">{item.variantLabel} &middot; Qty {item.qty}</p>
                  {item.custom && <p className="mt-0.5 text-xs text-muted">{item.custom.selections.map((s) => s.name).join(" · ")}</p>}
                  {item.cakeMessage && <p className="font-script text-lg leading-tight text-primary">&ldquo;{item.cakeMessage}&rdquo;</p>}
                </div>
                <span className="font-semibold text-secondary">{formatPrice(item.price * item.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-2 border-t border-line pt-4 text-secondary/80">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-semibold">{formatPrice(c.subtotal)}</dd></div>
            {order.fulfilment === "delivery" && <div className="flex justify-between"><dt>Delivery</dt><dd className="font-semibold">{c.delivery ? formatPrice(c.delivery) : "Free"}</dd></div>}
            {!!c.slot && <div className="flex justify-between"><dt>Time slot charge</dt><dd className="font-semibold">{formatPrice(c.slot)}</dd></div>}
            {!!c.urgent && <div className="flex justify-between"><dt>Urgent order</dt><dd className="font-semibold">{formatPrice(c.urgent)}</dd></div>}
            {!!c.discount && <div className="flex justify-between text-veg"><dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt><dd className="font-semibold">- {formatPrice(c.discount)}</dd></div>}
            {!!c.tax && <div className="flex justify-between"><dt>Tax</dt><dd className="font-semibold">{formatPrice(c.tax)}</dd></div>}
            {!!c.adjustment && <div className="flex justify-between"><dt>Design adjustment</dt><dd className="font-semibold">{c.adjustment > 0 ? "+ " : "- "}{formatPrice(Math.abs(c.adjustment))}</dd></div>}
            <div className="flex justify-between border-t border-dashed border-line pt-3 text-lg font-bold text-secondary"><dt>Total</dt><dd>{formatPrice(c.total)}</dd></div>
            {paid > 0 && balance > 0 && !closed && (
              <>
                <div className="flex justify-between text-veg"><dt>Paid online</dt><dd className="font-semibold">- {formatPrice(paid)}</dd></div>
                <div className="flex justify-between font-bold text-secondary"><dt>Balance due</dt><dd>{formatPrice(balance)}</dd></div>
              </>
            )}
          </dl>
        </div>

        <div className="space-y-5">
          <div className="card space-y-4 p-5 sm:p-6">
            <h3 className="text-lg font-semibold">{order.fulfilment === "pickup" ? "Pickup" : "Delivery"}</h3>
            <p className="flex gap-3 text-secondary"><CalendarDays className="mt-0.5 size-5 shrink-0 text-primary" /> {formatDate(order.slot.date)}</p>
            <p className="flex gap-3 text-secondary"><Clock className="mt-0.5 size-5 shrink-0 text-primary" /> {order.slot.label}</p>
            {order.fulfilment === "delivery" && order.address ? (
              <p className="flex gap-3 text-secondary"><MapPin className="mt-0.5 size-5 shrink-0 text-primary" /> <span>{[order.address.line1, order.address.line2, order.address.landmark, order.address.city].filter(Boolean).join(", ")} - {order.address.pincode}</span></p>
            ) : (
              <p className="flex gap-3 text-secondary"><Store className="mt-0.5 size-5 shrink-0 text-primary" /> Collect from our shop</p>
            )}
            <p className="flex gap-3 text-secondary"><CreditCard className="mt-0.5 size-5 shrink-0 text-primary" /> <span>{pm.method === "cod" ? (order.fulfilment === "pickup" ? "Pay at pickup" : "Cash on delivery") : isAdvance ? `${pm.advancePercent ?? ""}% advance online, rest on ${laterWhen}` : "Online payment"} <span className="capitalize text-muted">({pm.status.replace("_", " ")})</span></span></p>
          </div>

          <div className="card p-5 sm:p-6">
            <h3 className="text-lg font-semibold">Need help?</h3>
            <p className="mt-1 text-sm text-muted">Call us on <a href={`tel:${shop.phone.replace(/\s/g, "")}`} className="font-semibold text-primary">{shop.phone}</a> and mention your order number.</p>
            {canCancel && <button className="btn btn-outline btn-sm mt-4 !border-red-200 !text-red-600" onClick={cancel} disabled={busy !== ""}>{busy === "cancel" && <LoaderCircle className="size-4 animate-spin" />} Cancel order</button>}
          </div>
        </div>
      </div>

      <div className="mt-8 text-center"><Link href="/products" className="btn btn-outline">Continue shopping</Link></div>
    </div>
  );
}
