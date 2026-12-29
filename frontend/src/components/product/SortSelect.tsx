"use client";

import { useRouter } from "next/navigation";

const OPTIONS = [
  { value: "popular", label: "Most popular" },
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
];

/** Sort dropdown for the shop page. `query` is the current filter set so other filters are kept. */
export function SortSelect({ value, query }: { value: string; query: Record<string, string> }) {
  const router = useRouter();
  return (
    <select
      className="input !w-auto !py-2 !pr-8 !text-sm font-semibold"
      value={value}
      aria-label="Sort products"
      onChange={(e) => {
        const params = new URLSearchParams(query);
        if (e.target.value === "popular") params.delete("sort");
        else params.set("sort", e.target.value);
        params.delete("page");
        router.push(`/products${params.size ? `?${params}` : ""}`);
      }}
    >
      {OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
