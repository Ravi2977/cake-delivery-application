"use client";

import { useState, type FormEvent } from "react";
import { CircleCheck, LoaderCircle, MapPin, Store } from "lucide-react";
import { catalogService } from "@/services";
import { usePrefsStore } from "@/store/ui.store";
import { useHydrated } from "@/hooks/use-hydrated";
import { errorMessage, formatPrice } from "@/lib/utils";
import type { PincodeCheck } from "@/types";

/** "Do you deliver to my area?" - also remembers the pincode for checkout. */
export function PincodeChecker() {
  const hydrated = useHydrated();
  const saved = usePrefsStore((s) => s.pincode);
  const setPincode = usePrefsStore((s) => s.setPincode);
  const [value, setValue] = useState<string | null>(null);
  const [result, setResult] = useState<PincodeCheck | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const pincode = value ?? (hydrated ? saved : "");

  const check = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pincode)) return setError("Enter a 6 digit pincode");
    setLoading(true);
    setError("");
    try {
      const data = await catalogService.checkPincode(pincode);
      setResult(data);
      setPincode(pincode);
    } catch (err) {
      setError(errorMessage(err));
    }
    setLoading(false);
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-secondary">
        <MapPin className="size-4 text-primary" /> Check delivery in your area
      </p>
      <form onSubmit={check} className="flex gap-2">
        <input className="input !py-2.5" inputMode="numeric" maxLength={6} placeholder="Enter pincode" value={pincode} onChange={(e) => { setValue(e.target.value.replace(/\D/g, "")); setResult(null); }} aria-label="Pincode" />
        <button className="btn btn-dark btn-sm shrink-0" disabled={loading}>
          {loading ? <LoaderCircle className="size-4 animate-spin" /> : "Check"}
        </button>
      </form>
      <div aria-live="polite">
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        {result?.serviceable && (
          <p className="mt-2 flex items-start gap-2 text-sm font-medium text-veg">
            <CircleCheck className="mt-0.5 size-4 shrink-0" />
            <span>
              {result.message}
              {result.area ? ` to ${result.area}` : ""}.{result.freeDeliveryAbove ? ` Free above ${formatPrice(result.freeDeliveryAbove)}.` : ""}
            </span>
          </p>
        )}
        {result && !result.serviceable && (
          <p className="mt-2 flex items-start gap-2 text-sm font-medium text-amber-700">
            <Store className="mt-0.5 size-4 shrink-0" />
            <span>
              {result.message}
              {result.pickupEnabled && result.pickupAddress ? ` Pickup from: ${result.pickupAddress}` : ""}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
