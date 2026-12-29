import { API_ORIGIN } from "./config";

export { clsx as cn } from "clsx";

/** "Rs. 1,250" style price. */
export const formatPrice = (amount: number) => `₹${Math.round(amount || 0).toLocaleString("en-IN")}`;

/** Images uploaded to the backend are stored as "/uploads/..." - turn them into absolute URLs. */
export function mediaUrl(path?: string | null): string {
  if (!path) return "";
  return path.startsWith("/") ? `${API_ORIGIN}${path}` : path;
}

/** Same fix for images inside rich text written in the admin panel. */
export const fixHtmlMedia = (html = "") => html.replace(/(src|href)="\/(uploads|seed)\//g, `$1="${API_ORIGIN}/$2/`);

export function formatDate(value: string | Date, withTime = false) {
  const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    weekday: withTime ? undefined : "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** Local date as YYYY-MM-DD (what the API expects for delivery dates). */
export function toYmd(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong. Please try again.");

/** Lighten (amount > 0) or darken (amount < 0) a hex colour; used by the cake preview. */
export function shade(hex: string, amount: number) {
  const clean = /^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "ffffff";
  const channel = (i: number) => {
    const value = parseInt(clean.slice(i, i + 2), 16);
    const next = amount >= 0 ? value + (255 - value) * amount : value * (1 + amount);
    return Math.max(0, Math.min(255, Math.round(next))).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(2)}${channel(4)}`;
}
