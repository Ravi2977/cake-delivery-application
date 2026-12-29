"use client";

import { motion } from "framer-motion";
import { shade } from "@/lib/utils";
import type { CakeLook } from "@/types";

/**
 * Live illustration of a custom cake, drawn as layered SVG:
 * board -> tiers (side + top face) -> drips -> toppings -> message.
 * Everything is computed from a `CakeLook`, so the same component is used in the
 * builder, the cart and the landing page.
 */

type Point = [number, number];

const N = 72;

/** Outline of the top face (already squashed for perspective), centred on 0,0. */
function outline(shape: string, scale: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < N; i += 1) {
    const a = (i / N) * Math.PI * 2;
    if (shape === "heart") {
      const x = 16 * Math.sin(a) ** 3;
      const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      pts.push([x * 6.9 * scale, (y - 2.5) * 2.75 * scale]);
    } else if (shape === "square") {
      // Superellipse = rectangle with soft corners
      const c = Math.cos(a);
      const s = Math.sin(a);
      pts.push([Math.sign(c) * Math.abs(c) ** 0.32 * 110 * scale, Math.sign(s) * Math.abs(s) ** 0.32 * 44 * scale]);
    } else {
      pts.push([Math.cos(a) * 114 * scale, Math.sin(a) * 42 * scale]);
    }
  }
  return pts;
}

/** The part of the outline facing the viewer, ordered left to right. */
function frontArc(pts: Point[]): Point[] {
  let iLeft = 0;
  let iRight = 0;
  pts.forEach(([x], i) => {
    if (x < pts[iLeft][0]) iLeft = i;
    if (x > pts[iRight][0]) iRight = i;
  });
  const walk = (from: number, to: number) => {
    const out: Point[] = [];
    for (let i = from; ; i = (i + 1) % pts.length) {
      out.push(pts[i]);
      if (i === to) break;
    }
    return out;
  };
  const a = walk(iLeft, iRight);
  const b = walk(iRight, iLeft).reverse();
  const meanY = (arc: Point[]) => arc.reduce((sum, p) => sum + p[1], 0) / arc.length;
  return meanY(a) > meanY(b) ? a : b;
}

const toPath = (pts: Point[], dx: number, dy: number) => `M${pts.map(([x, y]) => `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`).join("L")}Z`;

/** Small deterministic random generator so sprinkles stay put between renders. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const isDark = (hex: string) => {
  const c = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 < 140;
};

const CHOCO = "#4a2c2a";
const SPRINKLE_COLORS = ["#d6336c", "#e9a23b", "#4fc3f7", "#7cb342", "#ffffff", "#9c6ade"];

function Topping({ code, x, y, i }: { code: string; x: number; y: number; i: number }) {
  switch (code) {
    case "cherries":
      return (
        <g>
          <path d={`M${x} ${y - 8} q5 -13 13 -14`} stroke="#5a7d3a" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx={x} cy={y - 6} r="7.5" fill="#c81e4a" />
          <circle cx={x - 2.5} cy={y - 8.5} r="2.2" fill="#fff" opacity=".6" />
        </g>
      );
    case "strawberries":
      return (
        <g>
          <path d={`M${x - 8} ${y - 14} q8 -6 16 0 q1 12 -8 17 q-9 -5 -8 -17z`} fill="#e23b54" />
          <path d={`M${x - 7} ${y - 15} l7 3 l7 -3 l-3 -4 l-4 3 l-4 -3z`} fill="#4c9a4a" />
          {[[-3, -9], [3, -9], [0, -4]].map(([dx, dy], k) => (
            <circle key={k} cx={x + dx} cy={y + dy} r=".9" fill="#ffe9a8" />
          ))}
        </g>
      );
    case "flowers":
      return (
        <g>
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse key={deg} cx={x} cy={y - 13} rx="4.2" ry="6.5" fill={i % 2 ? "#f8bbd0" : "#fff"} stroke="#e58fae" strokeWidth=".6" transform={`rotate(${deg} ${x} ${y - 7})`} />
          ))}
          <circle cx={x} cy={y - 7} r="3.2" fill="#f4b400" />
        </g>
      );
    case "macarons": {
      const color = ["#f6a5c0", "#b7e3c9", "#d7c4f0", "#ffe08a"][i % 4];
      return (
        <g>
          <ellipse cx={x} cy={y - 4} rx="10" ry="4.5" fill={shade(color, -0.12)} />
          <rect x={x - 9} y={y - 8} width="18" height="3.4" rx="1.5" fill="#fff8f1" />
          <ellipse cx={x} cy={y - 10} rx="10" ry="5" fill={color} />
        </g>
      );
    }
    case "candles": {
      const color = ["#d6336c", "#4fc3f7", "#e9a23b", "#7cb342", "#9c6ade"][i % 5];
      return (
        <g>
          <rect x={x - 2.5} y={y - 30} width="5" height="30" rx="1.5" fill={color} />
          <path d={`M${x - 2.5} ${y - 22} l5 -4 M${x - 2.5} ${y - 13} l5 -4`} stroke="#fff" strokeWidth="1.5" opacity=".7" />
          <path className="animate-flicker" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }} d={`M${x} ${y - 44} q6 8 0 13 q-6 -5 0 -13z`} fill="#ffb300" />
        </g>
      );
    }
    default:
      return null;
  }
}

interface Props {
  look: CakeLook;
  className?: string;
  /** Hide the "inside" swatch for small thumbnails. */
  compact?: boolean;
}

export function CakePreview({ look, className, compact = false }: Props) {
  const twoTier = look.tiers >= 2;
  const tiers = twoTier
    ? [
        { cx: 160, top: 172, height: 62, scale: 1 },
        { cx: 160, top: 112, height: 56, scale: 0.64 },
      ]
    : [{ cx: 160, top: 132, height: 78, scale: 1 }];

  const outside = look.outside || "#fffdf8";
  const side = shade(outside, -0.1);
  const drip = look.toppings.includes("drip");
  const textColor = isDark(outside) ? "#ffffff" : CHOCO;
  const topTier = tiers[tiers.length - 1];
  const topPts = outline(look.shape, topTier.scale);
  const rand = seeded(42);

  // Points on the top face: a fraction `k` of the way from the centre to the outline.
  const ring = (k: number, count: number, offset = 0): Point[] =>
    Array.from({ length: count }, (_v, i) => {
      const [x, y] = topPts[Math.floor(((i + offset) / count) * N) % N];
      return [topTier.cx + x * k, topTier.top + y * k];
    });
  const scatter = (count: number): Point[] =>
    Array.from({ length: count }, () => {
      const [x, y] = topPts[Math.floor(rand() * N)];
      const k = Math.sqrt(rand()) * 0.86;
      return [topTier.cx + x * k, topTier.top + y * k];
    });

  // Standing decorations, sorted back-to-front so nearer ones overlap farther ones.
  const standing: { code: string; x: number; y: number; i: number }[] = [];
  const place = (code: string, pts: Point[]) => pts.forEach(([x, y], i) => standing.push({ code, x, y, i }));
  if (look.toppings.includes("cherries")) place("cherries", ring(0.8, 8, 0.5));
  if (look.toppings.includes("macarons")) place("macarons", ring(0.56, 4, 0.5));
  if (look.toppings.includes("strawberries")) place("strawberries", ring(0.5, 5, 0.2));
  if (look.toppings.includes("flowers")) place("flowers", ring(0.34, 3, 0.9));
  if (look.toppings.includes("candles")) place("candles", ring(0.2, twoTier ? 3 : 5));
  standing.sort((a, b) => a.y - b.y);

  const message = (look.message || "").trim().slice(0, 28);
  const base = tiers[0];

  return (
    <svg viewBox="0 0 320 290" className={className} role="img" aria-label="Preview of your custom cake">
      <defs>
        <linearGradient id="cake-sheen" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".1" />
          <stop offset=".35" stopColor="#fff" stopOpacity=".16" />
          <stop offset="1" stopColor="#000" stopOpacity=".14" />
        </linearGradient>
      </defs>

      {/* Shadow + cake board */}
      <ellipse cx="160" cy={base.top + base.height + 16} rx="150" ry="22" fill="#000" opacity=".08" />
      <ellipse cx="160" cy={base.top + base.height + 8} rx="146" ry="50" fill="#fff" stroke="#eadbcd" strokeWidth="2" />

      {tiers.map((tier, t) => {
        const pts = outline(look.shape, tier.scale);
        const front = frontArc(pts);
        const sidePath =
          `M${front.map(([x, y]) => `${(x + tier.cx).toFixed(1)} ${(y + tier.top).toFixed(1)}`).join("L")}` +
          `L${[...front].reverse().map(([x, y]) => `${(x + tier.cx).toFixed(1)} ${(y + tier.top + tier.height).toFixed(1)}`).join("L")}Z`;
        const dripRand = seeded(7 + t);
        return (
          <g key={t}>
            <path d={sidePath} fill={side} style={{ transition: "fill .45s ease" }} />
            <path d={sidePath} fill="url(#cake-sheen)" />
            {/* Piped border along the bottom edge */}
            <path d={`M${front.map(([x, y]) => `${(x + tier.cx).toFixed(1)} ${(y + tier.top + tier.height - 3).toFixed(1)}`).join("L")}`} fill="none" stroke={shade(outside, 0.5)} strokeWidth="6" strokeLinecap="round" strokeDasharray="1 9" opacity=".9" />
            {drip &&
              front
                .filter((_p, i) => i % 3 === 1)
                .map(([x, y], i) => {
                  const len = 12 + dripRand() * tier.height * 0.45;
                  return <rect key={i} x={x + tier.cx - 4.5} y={y + tier.top - 4} width="9" height={len} rx="4.5" fill={CHOCO} />;
                })}
            <path d={toPath(pts, tier.cx, tier.top)} fill={drip ? CHOCO : outside} stroke={drip ? CHOCO : shade(outside, -0.16)} strokeWidth={drip ? 5 : 1.5} strokeLinejoin="round" style={{ transition: "fill .45s ease" }} />
            {drip && <path d={toPath(pts.map(([x, y]) => [x * 0.86, y * 0.86] as Point), tier.cx, tier.top)} fill="#fff" opacity=".07" />}
          </g>
        );
      })}

      {/* Flat decorations on the top face */}
      {look.toppings.includes("sprinkles") &&
        scatter(30).map(([x, y], i) => <rect key={`s${i}`} x={x - 3.5} y={y - 1.3} width="7" height="2.6" rx="1.3" fill={SPRINKLE_COLORS[i % SPRINKLE_COLORS.length]} transform={`rotate(${(i * 47) % 180} ${x} ${y})`} />)}
      {look.toppings.includes("chocochips") && scatter(18).map(([x, y], i) => <path key={`c${i}`} d={`M${x - 3.5} ${y} q3.5 -8 7 0 q-3.5 3 -7 0z`} fill="#3b2220" />)}

      {standing.map((item) => (
        <motion.g key={`${item.code}-${item.i}`} initial={{ opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 380, damping: 16, delay: item.i * 0.04 }}>
          <Topping {...item} />
        </motion.g>
      ))}

      {message && (
        <text x={base.cx} y={base.top + base.height * 0.62 + (look.shape === "heart" ? 10 : 6)} textAnchor="middle" fill={textColor} style={{ fontFamily: "var(--font-hand), cursive", fontSize: message.length > 18 ? 17 : 22, fontWeight: 700 }}>
          {message}
        </text>
      )}

      {/* What the cake looks like when you cut it */}
      {!compact && (
        <g transform="translate(248 226)">
          <rect x="0" y="0" width="62" height="52" rx="12" fill="#fff" stroke="#eadbcd" strokeWidth="1.5" />
          <rect x="9" y="8" width="44" height="26" rx="5" fill={look.sponge} style={{ transition: "fill .45s ease" }} />
          <rect x="9" y="18.5" width="44" height="5" fill={look.filling} style={{ transition: "fill .45s ease" }} />
          <rect x="9" y="8" width="44" height="26" rx="5" fill="none" stroke={side} strokeWidth="3" />
          <text x="31" y="46" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#8a7570" style={{ letterSpacing: ".08em" }}>
            INSIDE
          </text>
        </g>
      )}
    </svg>
  );
}
