"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Banknote, CalendarDays, CircleAlert, CircleCheck, CreditCard, LoaderCircle, Lock, MapPin, ShoppingBag, Store, Tag, Truck, X, Zap } from "lucide-react";
import { orderService } from "@/services";
import { selectSubtotal, toApiItems, useCartStore } from "@/store/cart.store";
import { useAuthStore } from "@/store/auth.store";
import { usePrefsStore, useUiStore } from "@/store/ui.store";
import { useHydrated } from "@/hooks/use-hydrated";
import { payForOrder } from "@/lib/razorpay";
import { errorMessage, formatDate, formatPrice, toYmd } from "@/lib/utils";
import { CartLine } from "@/components/cart/CartLine";
import type { CartPayload, CheckoutPayload, Quote, SiteSettings } from "@/types";

/** Local date N days from today as YYYY-MM-DD. */
const daysFromNow = (days: number) => toYmd(new Date(Date.now() + days * 864e5));

function Card({ step, title, children }: { step: number; title: string; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-3 text-xl font-semibold">
        <span className="grid size-8 place-items-center rounded-full bg-primary font-sans text-sm font-bold text-white">{step}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "text-lg font-bold text-secondary" : "text-secondary/80"}`}>
      <dt>{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

export function Checkout({ settings }: { settings: SiteSettings }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const items = useCartStore((s) => s.items);
  const subtotal = useCartStore(selectSubtotal);
  const couponCode = useCartStore((s) => s.couponCode);
  const setCoupon = useCartStore((s) => s.setCoupon);
  const clearCart = useCartStore((s) => s.clear);
  const user = useAuthStore((s) => s.user);
  const { pincode: savedPincode, setPincode: savePincode, rememberOrder } = usePrefsStore();
  const toast = useUiStore((s) => s.toast);

  const { order: orderRules, urgent, payment, builder } = settings;
  const slots = orderRules.slots;
  const hasCustom = items.some((i) => i.type === "custom");

  const [fulfilment, setFulfilment] = useState<"delivery" | "pickup">("delivery");
  const [pincode, setPincode] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [dateInput, setDate] = useState<string | null>(null);
  const [slotLabel, setSlotLabel] = useState(slots[0]?.label ?? "");
  const [isUrgent, setIsUrgent] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [method, setMethod] = useState<"razorpay" | "cod">(payment.razorpayEnabled ? "razorpay" : "cod");
  const [plan, setPlan] = useState<"full" | "partial">("full");
  const [terms, setTerms] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");

  const pin = pincode ?? (hydrated ? savedPincode : "");
  // Dates depend on the visitor's clock, so they are worked out in the browser only.
  const today = hydrated ? daysFromNow(0) : "";
  const leadHours = hasCustom ? Math.max(builder.leadTimeHours, orderRules.leadTimeHours) : orderRules.leadTimeHours;
  // Default to the first day on which every slot is far enough away.
  const date = dateInput ?? (hydrated ? daysFromNow(Math.ceil(leadHours / 24) + (leadHours >= 24 ? 1 : 0)) : "");
  // Form values fall back to the logged-in customer's details until edited.
  const field = (name: string) => form[name] ?? (hydrated && user ? ({ name: user.name, phone: user.phone || "", email: user.email } as Record<string, string>)[name] || "" : "");
  const set = (name: string) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const cart: CartPayload = useMemo(
    () => ({
      items: toApiItems(items),
      fulfilment,
      pincode: fulfilment === "delivery" && /^\d{6}$/.test(pin) ? pin : undefined,
      slot: date && slotLabel ? { date, label: slotLabel } : undefined,
      isUrgent,
      couponCode: couponCode || undefined,
    }),
    [items, fulfilment, pin, date, slotLabel, isUrgent, couponCode],
  );

  // Ask the server for the real total whenever something that affects the price changes.
  useEffect(() => {
    if (!hydrated || !items.length) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setQuoting(true);
      try {
        const next = await orderService.getQuote(cart);
        if (!cancelled) setQuote(next);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      }
      if (!cancelled) setQuoting(false);
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cart, hydrated, items.length]);

  if (!hydrated) return <div className="container-page py-10"><div className="skeleton h-96" /></div>;

  if (!items.length && !placing) {
    return (
      <div className="container-page grid min-h-[50vh] place-items-center py-16 text-center">
        <div>
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-primary/10 text-primary"><ShoppingBag className="size-9" /></span>
          <h1 className="mt-5 text-3xl font-semibold">Your cart is empty</h1>
          <p className="mt-2 text-muted">Add a few treats before checking out.</p>
          <Link href="/products" className="btn btn-primary mt-6">Start shopping</Link>
        </div>
      </div>
    );
  }

  const charges = quote?.charges;
  const total = charges?.total ?? subtotal;
  const issues = quote?.issues ?? [];
  const codBlocked = payment.codMaxAmount > 0 && total > payment.codMaxAmount;
  const noPayment = !payment.razorpayEnabled && !payment.codEnabled;
  // Advance payment: part now online, the rest on delivery / pickup (the server recalculates the same way).
  const partialAvailable = payment.partialEnabled && method === "razorpay" && (payment.partialMinOrder <= 0 || total >= payment.partialMinOrder);
  const payPlan = partialAvailable ? plan : "full";
  const advance = Math.min(total, Math.max(1, Math.round((total * payment.partialPercent) / 100)));
  const payNow = payPlan === "partial" ? advance : total;
  const payLater = total - payNow;
  const laterWhen = fulfilment === "pickup" ? "pickup" : "delivery";
  const urgentLabel = urgent.chargeType === "percent" ? `${urgent.chargeValue}% extra` : `+ ${formatPrice(urgent.chargeValue)}`;

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (code) setCoupon(code);
    setCouponInput("");
  };

  const placeOrder = async () => {
    setError("");
    const name = field("name").trim();
    const phone = field("phone").trim();
    if (name.length < 2) return setError("Please enter your name.");
    if (!/^[+\d][\d\s-]{8,15}$/.test(phone)) return setError("Please enter a valid phone number.");
    if (fulfilment === "delivery") {
      if (!/^\d{6}$/.test(pin)) return setError("Please enter your 6 digit delivery pincode.");
      if ((form.line1 || "").trim().length < 3) return setError("Please enter your delivery address.");
    }
    if (issues.length) return setError(issues[0]);
    if (!terms) return setError("Please accept the terms to place your order.");

    const payload: CheckoutPayload = {
      ...cart,
      customer: { name, phone, email: field("email").trim() || undefined },
      address: fulfilment === "delivery" ? { line1: form.line1.trim(), line2: form.line2?.trim() || undefined, landmark: form.landmark?.trim() || undefined, city: form.city?.trim() || undefined } : undefined,
      paymentMethod: method,
      paymentPlan: payPlan,
      customerNote: form.note?.trim() || undefined,
      termsAccepted: true,
    };

    setPlacing(true);
    try {
      const order = await orderService.create(payload);
      const token = order.accessToken;
      if (token) rememberOrder(order.orderNo, token);
      if (fulfilment === "delivery") savePincode(pin);
      clearCart();
      const orderUrl = `/order/${order.orderNo}`;

      if (order.status === "pending_payment") {
        try {
          const outcome = await payForOrder(order, token, { name: settings.general.siteName, color: settings.theme.primary });
          if (outcome.status === "paid") toast("Payment successful - thank you!");
          else toast("Payment not completed. You can pay from the order page.", "error");
        } catch (err) {
          toast(errorMessage(err), "error");
        }
        return router.push(orderUrl);
      }
      router.push(`${orderUrl}?placed=1`);
    } catch (err) {
      setError(errorMessage(err));
      setPlacing(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const summary = (
    <dl className="space-y-2.5">
      <Row label="Subtotal" value={formatPrice(charges?.subtotal ?? subtotal)} />
      {fulfilment === "delivery" && <Row label="Delivery" value={!charges || !cart.pincode ? "Enter pincode" : charges.delivery ? formatPrice(charges.delivery) : <span className="text-veg">Free</span>} />}
      {!!charges?.slot && <Row label="Time slot charge" value={formatPrice(charges.slot)} />}
      {!!charges?.urgent && <Row label="Urgent order" value={formatPrice(charges.urgent)} />}
      {!!charges?.discount && <Row label={`Discount (${quote?.couponCode})`} value={<span className="text-veg">- {formatPrice(charges.discount)}</span>} />}
      {!!charges?.tax && <Row label={`Tax (${orderRules.taxPercent}%)`} value={formatPrice(charges.tax)} />}
      <div className="border-t border-dashed border-line pt-3">
        <Row strong label="Total" value={<span className={quoting ? "opacity-50" : ""}>{formatPrice(total)}</span>} />
      </div>
      {payPlan === "partial" && (
        <div className="space-y-2 rounded-xl bg-primary/8 p-3">
          <Row strong label={`Pay now (${payment.partialPercent}% advance)`} value={<span className={quoting ? "opacity-50" : ""}>{formatPrice(payNow)}</span>} />
          <Row label={`Pay on ${laterWhen}`} value={formatPrice(payLater)} />
        </div>
      )}
    </dl>
  );

  return (
    <div className="container-page py-6 pb-32 md:py-10 lg:pb-10">
      <h1 className="mb-6 text-3xl font-semibold md:text-4xl">Checkout</h1>

      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-5 flex items-start gap-2 rounded-2xl bg-red-50 p-4 font-medium text-red-700" role="alert">
            <CircleAlert className="mt-0.5 size-5 shrink-0" /> {error}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-5">
          <Card step={1} title="How would you like it?">
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Delivery or pickup">
              {([["delivery", "Home delivery", Truck], ["pickup", "Pickup from shop", Store]] as const).map(([value, label, Icon]) => {
                const disabled = value === "pickup" && !orderRules.pickupEnabled;
                const selected = fulfilment === value;
                return (
                  <button key={value} type="button" role="radio" aria-checked={selected} disabled={disabled} onClick={() => setFulfilment(value)} className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-4 font-semibold transition-all ${selected ? "border-primary bg-primary/8 text-primary" : "border-line text-secondary hover:border-primary/40"} ${disabled ? "opacity-40" : ""}`}>
                    <Icon className="size-6" /> {label}
                  </button>
                );
              })}
            </div>

            {fulfilment === "delivery" ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="co-pincode">Pincode *</label>
                  <input id="co-pincode" className="input" inputMode="numeric" maxLength={6} placeholder="6 digit pincode" value={pin} onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))} autoComplete="postal-code" />
                </div>
                <div>
                  <label className="label" htmlFor="co-city">City</label>
                  <input id="co-city" className="input" value={form.city || ""} onChange={set("city")} autoComplete="address-level2" />
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="co-line1">House / flat no., building, street *</label>
                  <input id="co-line1" className="input" value={form.line1 || ""} onChange={set("line1")} autoComplete="address-line1" />
                </div>
                <div>
                  <label className="label" htmlFor="co-line2">Area / locality</label>
                  <input id="co-line2" className="input" value={form.line2 || ""} onChange={set("line2")} autoComplete="address-line2" />
                </div>
                <div>
                  <label className="label" htmlFor="co-landmark">Landmark</label>
                  <input id="co-landmark" className="input" value={form.landmark || ""} onChange={set("landmark")} />
                </div>
              </div>
            ) : (
              <p className="mt-5 flex items-start gap-3 rounded-2xl bg-secondary/5 p-4 text-secondary">
                <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
                <span><strong className="block">Collect your order from</strong>{orderRules.pickupAddress}<span className="mt-1 block text-sm text-muted">{settings.general.openingHours}</span></span>
              </p>
            )}
          </Card>

          <Card step={2} title="When do you need it?">
            <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
              <div>
                <label className="label" htmlFor="co-date"><CalendarDays className="mr-1 inline size-4" />Date</label>
                <input id="co-date" type="date" className="input" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <span className="label">Time slot</span>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Time slot">
                  {slots.map((slot) => (
                    <button key={slot.label} type="button" role="radio" aria-checked={slotLabel === slot.label} onClick={() => setSlotLabel(slot.label)} className={`chip !py-2.5 ${slotLabel === slot.label ? "chip-active" : ""}`}>
                      {slot.label}
                      {slot.extraCharge > 0 && <span className={slotLabel === slot.label ? "text-accent" : "text-primary"}>+{formatPrice(slot.extraCharge)}</span>}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <p className="mt-3 text-sm text-muted">
              {hasCustom ? `Custom cakes need at least ${builder.leadTimeHours} hours.` : `We need at least ${orderRules.leadTimeHours} hours to prepare your order.`}
            </p>

            {urgent.enabled && (
              <label className={`mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 transition-all ${isUrgent ? "border-accent bg-accent/12" : "border-line hover:border-accent/60"}`}>
                <input type="checkbox" className="mt-1 size-5 accent-[var(--color-primary)]" checked={isUrgent} onChange={(e) => setIsUrgent(e.target.checked)} />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-secondary">
                    <Zap className="size-4 fill-accent text-accent" /> Urgent order <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold">{urgentLabel}</span>
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">Need it sooner? We can deliver in as little as {urgent.minHours} hours (orders accepted {urgent.windowStart} - {urgent.windowEnd}).</span>
                  {isUrgent && <span className="mt-2 block rounded-xl bg-surface p-3 text-sm text-secondary/80">{urgent.terms}</span>}
                </span>
              </label>
            )}
          </Card>

          <Card step={3} title="Your details">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="co-name">Full name *</label>
                <input id="co-name" className="input" value={field("name")} onChange={set("name")} autoComplete="name" />
              </div>
              <div>
                <label className="label" htmlFor="co-phone">Phone number *</label>
                <input id="co-phone" className="input" type="tel" inputMode="tel" value={field("phone")} onChange={set("phone")} autoComplete="tel" placeholder="10 digit mobile number" />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="co-email">Email <span className="font-normal text-muted">(for order updates)</span></label>
                <input id="co-email" className="input" type="email" value={field("email")} onChange={set("email")} autoComplete="email" />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="co-note">Note for us <span className="font-normal text-muted">(optional)</span></label>
                <textarea id="co-note" className="input" rows={2} maxLength={500} value={form.note || ""} onChange={set("note")} placeholder="Gate code, call before delivery, etc." />
              </div>
            </div>
            {!user && <p className="mt-3 text-sm text-muted">Have an account? <Link href="/login?next=/checkout" className="font-semibold text-primary">Login</Link> to track all your orders in one place.</p>}
          </Card>

          <Card step={4} title="Payment">
            {noPayment ? (
              <p className="rounded-2xl bg-amber-50 p-4 text-amber-800">Online ordering is not available right now. Please call us on {settings.general.phone}.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Payment method">
                {payment.razorpayEnabled && (
                  <button type="button" role="radio" aria-checked={method === "razorpay"} onClick={() => setMethod("razorpay")} className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all ${method === "razorpay" ? "border-primary bg-primary/8" : "border-line hover:border-primary/40"}`}>
                    <CreditCard className="size-6 shrink-0 text-primary" />
                    <span><span className="block font-semibold text-secondary">Pay online</span><span className="block text-sm text-muted">UPI, cards, netbanking, wallets</span></span>
                  </button>
                )}
                {payment.codEnabled && (
                  <button type="button" role="radio" aria-checked={method === "cod"} disabled={codBlocked} onClick={() => setMethod("cod")} className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition-all ${method === "cod" ? "border-primary bg-primary/8" : "border-line hover:border-primary/40"} ${codBlocked ? "opacity-45" : ""}`}>
                    <Banknote className="size-6 shrink-0 text-primary" />
                    <span><span className="block font-semibold text-secondary">{fulfilment === "pickup" ? "Pay at pickup" : "Cash on delivery"}</span><span className="block text-sm text-muted">{codBlocked ? `Available up to ${formatPrice(payment.codMaxAmount)}` : "Pay when you receive it"}</span></span>
                  </button>
                )}
              </div>
            )}
            {partialAvailable && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="How much to pay now">
                {([
                  ["full", "Pay full amount", `${formatPrice(total)} now`],
                  ["partial", `Pay ${payment.partialPercent}% advance`, `${formatPrice(advance)} now, ${formatPrice(total - advance)} on ${laterWhen}`],
                ] as const).map(([value, label, hint]) => (
                  <button key={value} type="button" role="radio" aria-checked={plan === value} onClick={() => setPlan(value)} className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all ${plan === value ? "border-primary bg-primary/8" : "border-line hover:border-primary/40"}`}>
                    <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 ${plan === value ? "border-primary" : "border-line"}`}>{plan === value && <span className="size-2.5 rounded-full bg-primary" />}</span>
                    <span><span className="block font-semibold text-secondary">{label}</span><span className="block text-sm text-muted">{hint}</span></span>
                  </button>
                ))}
              </div>
            )}
            {payPlan === "partial" && (
              <p className="mt-3 text-sm text-muted">Pay the rest by cash or UPI on {laterWhen}, or online any time from your order page.</p>
            )}
            {quote?.needsApproval && (
              <p className="mt-4 flex items-start gap-2 rounded-2xl bg-accent/15 p-4 text-sm text-secondary">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" /> Your custom cake includes a reference photo, so our baker will confirm the final price first. {method === "razorpay" ? "You pay only after that." : ""}
              </p>
            )}
          </Card>
        </div>

        {/* ---- Order summary ---- */}
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="card p-5 sm:p-6">
            <h2 className="mb-1 text-xl font-semibold">Order summary</h2>
            <div className="max-h-72 divide-y divide-line overflow-y-auto">
              {items.map((item) => <CartLine key={item.key} item={item} />)}
            </div>

            <div className="my-4 border-t border-line pt-4">
              {couponCode ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-veg/60 bg-veg/8 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-sm font-semibold text-veg"><Tag className="size-4" /> {couponCode} {quote?.couponCode === couponCode ? "applied" : ""}</span>
                  <button onClick={() => setCoupon("")} className="grid size-7 place-items-center rounded-full text-muted hover:bg-black/5" aria-label="Remove coupon"><X className="size-4" /></button>
                </div>
              ) : (
                <form onSubmit={(e) => { e.preventDefault(); applyCoupon(); }} className="flex gap-2">
                  <input className="input !py-2.5 uppercase placeholder:normal-case" placeholder="Coupon code" value={couponInput} onChange={(e) => setCouponInput(e.target.value)} aria-label="Coupon code" />
                  <button className="btn btn-outline btn-sm shrink-0" disabled={!couponInput.trim()}>Apply</button>
                </form>
              )}
              {quote?.couponError && couponCode && <p className="mt-2 text-sm text-red-600" role="alert">{quote.couponError}</p>}
            </div>

            {summary}

            <p className="mt-3 text-sm text-muted">
              {fulfilment === "pickup" ? "Pickup" : "Delivery"} on <strong className="text-secondary">{formatDate(date)}</strong>{slotLabel ? `, ${slotLabel}` : ""}
            </p>

            {issues.length > 0 && (
              <ul className="mt-4 space-y-2" aria-live="polite">
                {issues.map((issue) => (
                  <li key={issue} className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-800"><CircleAlert className="mt-0.5 size-4 shrink-0" /> {issue}</li>
                ))}
              </ul>
            )}

            <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-secondary/80">
              <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
              <span>I agree to the order terms. <span className="text-muted">{orderRules.terms} {orderRules.cancellationPolicy}</span></span>
            </label>

            <button className="btn btn-primary btn-block mt-5 hidden lg:flex" onClick={placeOrder} disabled={placing || quoting || noPayment}>
              {placing ? <LoaderCircle className="size-4 animate-spin" /> : <Lock className="size-4" />}
              {placing ? "Placing your order..." : quote?.needsApproval ? "Send for review" : method === "razorpay" ? `Pay ${formatPrice(payNow)}${payPlan === "partial" ? " advance" : ""}` : `Place order · ${formatPrice(total)}`}
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(59_34_32/0.08)] backdrop-blur-lg lg:hidden">
        <div className="flex items-center gap-4">
          <div className="leading-tight">
            <span className="block text-xs text-muted">{payPlan === "partial" ? "Pay now" : "Total"}</span>
            <span className={`block font-display text-2xl font-semibold text-secondary ${quoting ? "opacity-50" : ""}`}>{formatPrice(payNow)}</span>
            {payPlan === "partial" && <span className="block text-xs text-muted">of {formatPrice(total)}</span>}
          </div>
          <button className="btn btn-primary flex-1" onClick={placeOrder} disabled={placing || quoting || noPayment}>
            {placing ? <LoaderCircle className="size-4 animate-spin" /> : <Lock className="size-4" />}
            {placing ? "Placing..." : quote?.needsApproval ? "Send for review" : method === "razorpay" ? "Pay now" : "Place order"}
          </button>
        </div>
      </div>
    </div>
  );
}
