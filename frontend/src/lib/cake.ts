import type { BuilderData, CakeLook, CakeOption, CakeOptionType, CakeSelections } from "@/types";

/** Builder steps in the order the customer walks through them. */
export const BUILDER_STEPS: { type: CakeOptionType; title: string; hint: string; required?: boolean; multiple?: boolean }[] = [
  { type: "shape", title: "Shape", hint: "Pick the shape of your cake", required: true },
  { type: "size", title: "Size", hint: "How many people is it for?", required: true },
  { type: "flavour", title: "Flavour", hint: "Choose the sponge", required: true },
  { type: "filling", title: "Filling", hint: "What goes between the layers" },
  { type: "frosting", title: "Frosting", hint: "The cream on the outside" },
  { type: "colour", title: "Colour", hint: "Colour of the frosting" },
  { type: "topping", title: "Toppings", hint: "Add as many as you like", multiple: true },
];

/** A nice default cake for banners and empty states. */
export const SAMPLE_LOOK: CakeLook = {
  shape: "round",
  tiers: 2,
  outside: "#f8bbd0",
  sponge: "#5a3323",
  filling: "#fff8f1",
  toppings: ["drip", "cherries", "candles", "sprinkles"],
};

const find = (options: CakeOption[], id?: string | null) => options.find((o) => o._id === id);

/** The options behind a set of selected ids. */
export function resolveSelections(data: BuilderData, selections: CakeSelections) {
  const { options } = data;
  return {
    shape: find(options.shape, selections.shape),
    size: find(options.size, selections.size),
    flavour: find(options.flavour, selections.flavour),
    filling: find(options.filling, selections.filling),
    frosting: find(options.frosting, selections.frosting),
    colour: find(options.colour, selections.colour),
    toppings: options.topping.filter((o) => selections.toppings.includes(o._id)),
  };
}

/** How shiny the frosting looks in 3D. Set the option's "Preview code" to matte / smooth / glossy, or it is guessed from the name. */
function frostingFinish(frosting?: CakeOption): CakeLook["finish"] {
  const hint = `${frosting?.code || ""} ${frosting?.name || ""}`.toLowerCase();
  if (/glossy|ganache|glaze|mirror/.test(hint)) return "glossy";
  if (/smooth|fondant|butter/.test(hint)) return "smooth";
  return "matte";
}

/** What the cake previews (SVG and 3D) should draw for the current selections. */
export function buildLook(data: BuilderData, selections: CakeSelections, message?: string): CakeLook {
  const chosen = resolveSelections(data, selections);
  return {
    shape: chosen.shape?.code || "round",
    tiers: chosen.shape?.tiers || 1,
    // The frosting itself can be coloured (ganache is brown); otherwise the chosen colour applies.
    outside: chosen.frosting?.colorHex || chosen.colour?.colorHex || "#fffdf8",
    sponge: chosen.flavour?.colorHex || "#f3d7a6",
    filling: chosen.filling?.colorHex || "#fff8f1",
    toppings: chosen.toppings.map((t) => t.code || "").filter(Boolean),
    message,
    weightKg: chosen.size?.weightKg || 1,
    finish: frostingFinish(chosen.frosting),
  };
}

/**
 * Instant price shown while designing. Mirrors the backend formula:
 * each option is a fixed price or a per-kg rate x weight, plus the design fee.
 * The server recalculates the real price when the cake is added to the cart.
 */
export function estimatePrice(data: BuilderData, selections: CakeSelections, hasReference: boolean) {
  const chosen = resolveSelections(data, selections);
  const weightKg = chosen.size?.weightKg || 1;
  const picked = [chosen.shape, chosen.size, chosen.flavour, chosen.filling, chosen.frosting, chosen.colour, ...chosen.toppings].filter((o): o is CakeOption => Boolean(o));
  const lines = picked.map((o) => ({ type: o.type, name: o.name, amount: Math.round(o.priceType === "perKg" ? o.price * weightKg : o.price) }));
  const fees = data.config.designFee + (hasReference ? data.config.referenceImageFee : 0);
  return { weightKg, lines, fees, total: lines.reduce((sum, l) => sum + l.amount, 0) + fees };
}

/** Price label for one option given the currently selected weight. */
export function optionPriceLabel(option: CakeOption, weightKg: number) {
  if (!option.price) return option.type === "size" ? "" : "Included";
  const amount = Math.round(option.priceType === "perKg" ? option.price * weightKg : option.price);
  return `+ ₹${amount.toLocaleString("en-IN")}`;
}
