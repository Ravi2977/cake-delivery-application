"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api, ApiError } from "@/lib/api-client";
import { authService } from "@/services";
import type { User } from "@/types";

interface AuthState {
  token: string | null;
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { name: string; email: string; phone?: string; password: string }) => Promise<void>;
  setUser: (user: User) => void;
  /** Re-check the saved token (e.g. after a page reload); logs out if it is no longer valid. */
  refresh: () => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,

      login: async (email, password) => {
        const { token, user } = await authService.login({ email, password });
        set({ token, user });
      },

      register: async (input) => {
        const { token, user } = await authService.register(input);
        set({ token, user });
      },

      setUser: (user) => set({ user }),

      refresh: async () => {
        if (!get().token) return;
        try {
          set({ user: await authService.me() });
        } catch (err) {
          // Log out only when the server rejects the token. A network error, a server hiccup or a
          // request cancelled by a quick page refresh must not wipe a valid login.
          if (err instanceof ApiError && err.status === 401) set({ token: null, user: null });
        }
      },

      logout: () => set({ token: null, user: null }),
    }),
    { name: "bakery-auth", version: 1 },
  ),
);

// Every API request made through the shared client carries the customer's token.
api.setTokenGetter(() => useAuthStore.getState().token);
