"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Info, LoaderCircle, ShoppingBag, Trash2, Users } from "lucide-react";
import { builderService } from "@/services";
import { useCartStore } from "@/store/cart.store";
import { useUiStore } from "@/store/ui.store";
import { BUILDER_STEPS, buildLook, estimatePrice, optionPriceLabel, resolveSelections } from "@/lib/cake";
import { errorMessage, formatPrice, mediaUrl } from "@/lib/utils";
import type { BuilderData, CakeLook, CakeOption, CakeSelections } from "@/types";
import { CakePreview } from "./CakePreview";

// three.js is only downloaded when someone opens the builder.
const Cake3D = dynamic(() => import("./Cake3D"), {
  ssr: false,
  loading: () => <div className="skeleton h-56 w-full sm:h-64 lg:h-[min(28rem,48vh)]" aria-label="Loading 3D preview" />,
});

/** Start with a sensible cake so the preview is never empty. */
function defaultSelections(data: BuilderData): CakeSelections {
  const { options } = data;
  return {
    shape: options.shape[0]?._id,
    size: (options.size.find((s) => s.weightKg === 1) ?? options.size[0])?._id,
    flavour: options.flavour[0]?._id,
    filling: options.filling[0]?._id ?? null,
    frosting: options.frosting[0]?._id ?? null,
    colour: options.colour[1]?._id ?? options.colour[0]?._id ?? null,
    toppings: [],
  };
}

const BASE_LOOK: CakeLook = { shape: "round", tiers: 1, outside: "#fff3e6", sponge: "#f3d7a6", filling: "#fff8f1", toppings: [] };

/** Small picture shown on each option card. */
function OptionVisual({ option }: { option: CakeOption }) {
  if (option.type === "shape") return <CakePreview compact className="h-16 w-full" look={{ ...BASE_LOOK, outside: "#f8bbd0", shape: option.code || "round", tiers: option.tiers || 1 }} />;
  if (option.type === "topping") return <CakePreview compact className="h-16 w-full" look={{ ...BASE_LOOK, toppings: option.code ? [option.code] : [] }} />;
  if (option.type === "size") {
    return (
      <span className="grid size-14 place-items-center rounded-full bg-primary/10 font-display text-lg font-semibold text-primary">
        {option.weightKg}
        <span className="-mt-3 text-[10px] font-bold tracking-wider uppercase">kg</span>
      </span>
    );
  }
  return <span className="size-12 rounded-full border-4 border-white shadow-soft ring-1 ring-line" style={{ background: option.colorHex || "#fff8f1" }} />;
}

export function CakeBuilder({ data }: { data: BuilderData }) {
  const { config } = data;
  const addCustomCake = useCartStore((s) => s.addCustomCake);
  const openCart = useUiStore((s) => s.openCart);

  const [selections, setSelections] = useState<CakeSelections>(() => defaultSelections(data));
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState("");
  const [notes, setNotes] = useState("");
  const [referenceImage, setReferenceImage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  // Steps that actually have options, followed by the final "finish" step.
  const steps = useMemo(() => BUILDER_STEPS.filter((s) => data.options[s.type]?.length > 0), [data]);
  const isFinish = step >= steps.length;
  const current = steps[Math.min(step, steps.length - 1)];

  const chosen = resolveSelections(data, selections);
  const look = buildLook(data, selections, message);
  const price = estimatePrice(data, selections, Boolean(referenceImage));
  const frostingHasColour = Boolean(chosen.frosting?.colorHex);

  const isSelected = (option: CakeOption) => (option.type === "topping" ? selections.toppings.includes(option._id) : selections[option.type] === option._id);

  const choose = (option: CakeOption) => {
    setError("");
    setSelections((prev) => {
      if (option.type === "topping") {
        const has = prev.toppings.includes(option._id);
        return { ...prev, toppings: has ? prev.toppings.filter((id) => id !== option._id) : [...prev.toppings, option._id] };
      }
      const required = BUILDER_STEPS.find((s) => s.type === option.type)?.required;
      // Optional steps can be switched off by tapping the selected option again.
      if (!required && prev[option.type] === option._id) return { ...prev, [option.type]: null };
      return { ...prev, [option.type]: option._id };
    });
  };

  const goTo = (next: number) => {
    setStep(Math.max(0, Math.min(steps.length, next)));
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) return setError("Photo is too large. Please choose one under 8 MB.");
    setUploading(true);
    setError("");
    try {
      setReferenceImage(await builderService.uploadReferenceImage(file));
    } catch (err) {
      setError(errorMessage(err));
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const addToCart = async () => {
    setAdding(true);
    setError("");
    try {
      // The server confirms the price, so what lands in the cart is always correct.
      const confirmed = await builderService.getPrice(selections, Boolean(referenceImage));
      addCustomCake({
        name: `Custom Cake (${confirmed.weightKg} kg)`,
        variantLabel: [chosen.shape?.name, chosen.flavour?.name].filter(Boolean).join(", "),
        price: confirmed.total,
        selections,
        summary: confirmed.lines.map((l) => ({ type: l.type, name: l.name })),
        look,
        cakeMessage: message.trim() || undefined,
        notes: notes.trim() || undefined,
        referenceImage: referenceImage || undefined,
      });
      openCart(); // the cart drawer itself confirms that the cake was added
    } catch (err) {
      setError(errorMessage(err));
    }
    setAdding(false);
  };

  return (
    <div ref={topRef} className="container-page scroll-mt-24 py-5 pb-28 md:py-8 lg:pb-10">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-8">
        {/* ---- Live preview ---- */}
        <div className="sticky top-16 z-20 -mx-4 self-start border-b border-line bg-cream/95 px-4 pt-2 pb-3 backdrop-blur-md md:top-20 lg:top-28 lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <div className="relative overflow-hidden rounded-3xl border border-line bg-linear-to-b from-surface to-primary/8 lg:rounded-[2rem] lg:shadow-soft">
            <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-accent/20 blur-2xl" />
            <Cake3D look={look} className="h-56 w-full sm:h-64 lg:h-[min(28rem,48vh)]" fallback={<CakePreview look={look} className="relative mx-auto h-44 w-full sm:h-56 lg:h-[min(26rem,44vh)]" />} />
            <div className="pointer-events-none absolute top-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-secondary shadow-soft">Live 3D preview</div>
            <div className="pointer-events-none absolute top-3 right-3 hidden rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-muted shadow-soft sm:block">The slice shows the inside</div>
          </div>

          <div className="mt-3 hidden lg:block">
            <div className="card p-5">
              <h2 className="mb-3 text-lg font-semibold">Your cake</h2>
              <ul className="space-y-1.5 text-sm">
                {price.lines.map((line) => (
                  <li key={`${line.type}-${line.name}`} className="flex justify-between gap-3">
                    <span className="text-muted capitalize">{line.type}: <span className="font-medium text-secondary normal-case">{line.name}</span></span>
                    <span className="shrink-0 font-medium text-secondary">{line.amount ? formatPrice(line.amount) : "-"}</span>
                  </li>
                ))}
                <li className="flex justify-between gap-3">
                  <span className="text-muted">Custom design fee{referenceImage ? " + reference photo" : ""}</span>
                  <span className="font-medium text-secondary">{formatPrice(price.fees)}</span>
                </li>
              </ul>
              <div className="mt-3 flex items-center justify-between border-t border-dashed border-line pt-3">
                <span className="font-semibold text-secondary">Total</span>
                <motion.span key={price.total} initial={{ scale: 1.2, color: "var(--color-primary)" }} animate={{ scale: 1, color: "var(--color-secondary)" }} className="font-display text-3xl font-semibold">
                  {formatPrice(price.total)}
                </motion.span>
              </div>
            </div>
          </div>
        </div>

        {/* ---- Steps ---- */}
        <div className="min-w-0">
          <ol className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar lg:mx-0 lg:flex-wrap lg:px-0" aria-label="Steps">
            {[...steps.map((s) => s.title), "Finish"].map((title, i) => {
              const done = i < step;
              const active = i === step;
              return (
                <li key={title}>
                  <button onClick={() => goTo(i)} aria-current={active ? "step" : undefined} className={`flex items-center gap-2 rounded-full border-2 py-1.5 pr-4 pl-1.5 text-sm font-semibold whitespace-nowrap transition-all ${active ? "border-primary bg-primary text-white shadow-lg shadow-primary/25" : done ? "border-primary/30 bg-primary/8 text-primary" : "border-line bg-surface text-muted hover:border-primary/40"}`}>
                    <span className={`grid size-6 place-items-center rounded-full text-xs ${active ? "bg-white text-primary" : done ? "bg-primary text-white" : "bg-secondary/8"}`}>{done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}</span>
                    {title}
                  </button>
                </li>
              );
            })}
          </ol>

          <AnimatePresence mode="wait">
            <motion.div key={isFinish ? "finish" : current.type} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
              {!isFinish ? (
                <>
                  <h2 className="text-2xl font-semibold md:text-3xl">{current.title}</h2>
                  <p className="mt-1 mb-4 text-muted">
                    {current.hint}
                    {!current.required && !current.multiple && " (optional - tap again to remove)"}
                  </p>
                  {current.type === "colour" && frostingHasColour && (
                    <p className="mb-4 flex items-start gap-2 rounded-xl bg-accent/15 p-3 text-sm text-secondary">
                      <Info className="mt-0.5 size-4 shrink-0" /> {chosen.frosting?.name} has its own colour, so it is shown on the preview instead.
                    </p>
                  )}
                  <div className={`grid gap-3 ${current.type === "colour" ? "grid-cols-3 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"}`} role={current.multiple ? "group" : "radiogroup"} aria-label={current.title}>
                    {data.options[current.type].map((option, i) => {
                      const selected = isSelected(option);
                      const label = optionPriceLabel(option, price.weightKg);
                      return (
                        <motion.button
                          key={option._id}
                          type="button"
                          role={current.multiple ? "checkbox" : "radio"}
                          aria-checked={selected}
                          onClick={() => choose(option)}
                          initial={{ opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.035 }}
                          whileTap={{ scale: 0.96 }}
                          className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 p-3 text-center transition-all duration-300 ${selected ? "border-primary bg-primary/8 shadow-soft" : "border-line bg-surface hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft"}`}
                        >
                          {selected && (
                            <motion.span layoutId={current.multiple ? undefined : `tick-${current.type}`} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-primary text-white">
                              <Check className="size-3" strokeWidth={3.5} />
                            </motion.span>
                          )}
                          <span className="grid h-16 w-full place-items-center"><OptionVisual option={option} /></span>
                          <span className="leading-tight font-semibold text-secondary">{option.name}</span>
                          {option.serves && <span className="flex items-center gap-1 text-xs text-muted"><Users className="size-3" /> {option.serves}</span>}
                          {option.description && <span className="text-xs leading-snug text-muted">{option.description}</span>}
                          {label && <span className={`text-xs font-bold ${label === "Included" ? "text-veg" : "text-primary"}`}>{label}</span>}
                        </motion.button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-2xl font-semibold md:text-3xl">Finishing touches</h2>
                  <p className="mt-1 mb-5 text-muted">Add a message and anything else our baker should know.</p>

                  <div className="space-y-5">
                    <div>
                      <label className="label" htmlFor="builder-message">Message on the cake <span className="font-normal text-muted">(optional)</span></label>
                      <input id="builder-message" className="input" maxLength={config.maxMessageLength} placeholder="e.g. Happy Birthday Aarav" value={message} onChange={(e) => setMessage(e.target.value)} />
                      <p className="mt-1 text-right text-xs text-muted">{message.length}/{config.maxMessageLength}</p>
                    </div>

                    <div>
                      <label className="label" htmlFor="builder-notes">Special instructions <span className="font-normal text-muted">(optional)</span></label>
                      <textarea id="builder-notes" className="input" rows={3} maxLength={500} placeholder="Theme, colours to avoid, less sweet, allergy notes..." value={notes} onChange={(e) => setNotes(e.target.value)} />
                    </div>

                    <div>
                      <span className="label">Reference photo <span className="font-normal text-muted">(optional{config.referenceImageFee ? `, + ${formatPrice(config.referenceImageFee)}` : ""})</span></span>
                      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="builder-file" onChange={(e) => onFile(e.target.files?.[0])} />
                      {referenceImage ? (
                        <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={mediaUrl(referenceImage)} alt="Your reference" className="size-20 rounded-xl object-cover" />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-secondary">Photo added</p>
                            {config.requireApprovalWithReference && <p className="text-sm text-muted">We will confirm the final price before you pay.</p>}
                          </div>
                          <button onClick={() => setReferenceImage("")} className="grid size-10 place-items-center rounded-full text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove photo"><Trash2 className="size-4" /></button>
                        </div>
                      ) : (
                        <label htmlFor="builder-file" className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-line bg-surface p-6 text-center transition-colors hover:border-primary hover:bg-primary/5">
                          {uploading ? <LoaderCircle className="size-7 animate-spin text-primary" /> : <ImagePlus className="size-7 text-primary" />}
                          <span className="font-semibold text-secondary">{uploading ? "Uploading..." : "Upload a design you like"}</span>
                          <span className="text-sm text-muted">Saw a cake on Instagram or Pinterest? Show us. JPG or PNG, up to 8 MB.</span>
                        </label>
                      )}
                    </div>

                    <div className="card p-5 lg:hidden">
                      <h3 className="mb-3 text-lg font-semibold">Price breakdown</h3>
                      <ul className="space-y-1.5 text-sm">
                        {price.lines.map((line) => (
                          <li key={`${line.type}-${line.name}`} className="flex justify-between gap-3">
                            <span className="text-muted capitalize">{line.type}: <span className="font-medium text-secondary normal-case">{line.name}</span></span>
                            <span className="shrink-0 font-medium text-secondary">{line.amount ? formatPrice(line.amount) : "-"}</span>
                          </li>
                        ))}
                        <li className="flex justify-between gap-3"><span className="text-muted">Custom design fee{referenceImage ? " + reference photo" : ""}</span><span className="font-medium text-secondary">{formatPrice(price.fees)}</span></li>
                      </ul>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-2xl bg-secondary/5 p-4 text-sm text-secondary/80">
                      <Info className="mt-0.5 size-4 shrink-0 text-primary" />
                      <p>{config.terms} Custom cakes need at least {config.leadTimeHours} hours.</p>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </AnimatePresence>

          {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700" role="alert">{error}</p>}

          {/* Desktop navigation */}
          <div className="mt-8 hidden items-center justify-between gap-3 lg:flex">
            <button className="btn btn-outline" onClick={() => goTo(step - 1)} disabled={step === 0}><ArrowLeft className="size-4" /> Back</button>
            {isFinish ? (
              <button className="btn btn-primary" onClick={addToCart} disabled={adding || uploading}>
                {adding ? <LoaderCircle className="size-4 animate-spin" /> : <ShoppingBag className="size-4" />} Add to cart &middot; {formatPrice(price.total)}
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => goTo(step + 1)}>Next: {steps[step + 1]?.title ?? "Finish"} <ArrowRight className="size-4" /></button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(59_34_32/0.08)] backdrop-blur-lg lg:hidden">
        <div className="flex items-center gap-3">
          <div className="mr-auto leading-tight">
            <span className="block text-xs text-muted">Total</span>
            <motion.span key={price.total} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className="block origin-left font-display text-2xl font-semibold text-secondary">{formatPrice(price.total)}</motion.span>
          </div>
          {step > 0 && <button className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-line text-secondary" onClick={() => goTo(step - 1)} aria-label="Previous step"><ArrowLeft className="size-5" /></button>}
          {isFinish ? (
            <button className="btn btn-primary" onClick={addToCart} disabled={adding || uploading}>{adding ? <LoaderCircle className="size-4 animate-spin" /> : <ShoppingBag className="size-4" />} Add to cart</button>
          ) : (
            <button className="btn btn-primary" onClick={() => goTo(step + 1)}>Next <ArrowRight className="size-4" /></button>
          )}
        </div>
      </div>
    </div>
  );
}
