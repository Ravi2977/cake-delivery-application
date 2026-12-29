"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Toast {
  id: number;
  message: string;
  type: "success" | "error";
}

interface UiState {
  cartOpen: boolean;
  menuOpen: boolean;
  toasts: Toast[];
  openCart: () => void;
  closeCart: () => void;
  setMenuOpen: (open: boolean) => void;
  toast: (message: string, type?: Toast["type"]) => void;
  dismissToast: (id: number) => void;
}

let toastId = 0;

/** Short-lived interface state: drawers and toast messages. */
export const useUiStore = create<UiState>((set) => ({
  cartOpen: false,
  menuOpen: false,
  toasts: [],
  openCart: () => set({ cartOpen: true, menuOpen: false }),
  closeCart: () => set({ cartOpen: false }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  toast: (message, type = "success") => {
    toastId += 1;
    const id = toastId;
    set((state) => ({ toasts: [...state.toasts.slice(-2), { id, message, type }] }));
    setTimeout(() => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })), 4000);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

interface PrefsState {
  /** Delivery pincode the customer last checked. */
  pincode: string;
  /** Site-wide "show only eggless" switch. */
  egglessOnly: boolean;
  /** Access tokens of orders placed as a guest, so they can be reopened later from this browser. */
  orderTokens: Record<string, string>;
  setPincode: (pincode: string) => void;
  setEgglessOnly: (value: boolean) => void;
  rememberOrder: (orderNo: string, token: string) => void;
}

/** Customer preferences that should survive a refresh. */
export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      pincode: "",
      egglessOnly: false,
      orderTokens: {},
      setPincode: (pincode) => set({ pincode }),
      setEgglessOnly: (egglessOnly) => set({ egglessOnly }),
      rememberOrder: (orderNo, token) => set((state) => ({ orderTokens: { ...state.orderTokens, [orderNo]: token } })),
    }),
    { name: "bakery-prefs", version: 1 },
  ),
);
