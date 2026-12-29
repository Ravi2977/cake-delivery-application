"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { CakeSlice, LoaderCircle } from "lucide-react";
import { useAuthStore } from "@/store/auth.store";
import { useUiStore } from "@/store/ui.store";
import { useHydrated } from "@/hooks/use-hydrated";
import { errorMessage } from "@/lib/utils";

/** Only same-site paths are accepted as a post-login destination. */
const safeNext = () => {
  const next = new URLSearchParams(window.location.search).get("next") || "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/account";
};

/** Login and sign-up share one form. */
export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const { user, login, register } = useAuthStore();
  const toast = useUiStore((s) => s.toast);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isRegister = mode === "register";

  // Already logged in? Go straight to the account page.
  useEffect(() => {
    if (hydrated && user && !loading) router.replace(safeNext());
  }, [hydrated, user, loading, router]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setLoading(true);
    setError("");
    try {
      if (isRegister) await register({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() || undefined, password: form.password });
      else await login(form.email.trim(), form.password);
      toast(isRegister ? "Welcome! Your account is ready." : "Welcome back!");
      router.replace(safeNext());
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <div className="container-page grid min-h-[70vh] place-items-center py-10">
      <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="card w-full max-w-md p-6 sm:p-8">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-linear-to-br from-primary to-accent text-white shadow-lg shadow-primary/30"><CakeSlice className="size-7" /></span>
        <h1 className="mt-4 text-center text-3xl font-semibold">{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p className="mt-1 text-center text-muted">{isRegister ? "Track orders and check out faster." : "Login to see your orders."}</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {isRegister && (
            <div>
              <label className="label" htmlFor="auth-name">Full name</label>
              <input id="auth-name" name="name" className="input" required minLength={2} maxLength={60} autoComplete="name" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="auth-email">Email</label>
            <input id="auth-email" name="email" type="email" className="input" required autoComplete="email" />
          </div>
          {isRegister && (
            <div>
              <label className="label" htmlFor="auth-phone">Phone <span className="font-normal text-muted">(optional)</span></label>
              <input id="auth-phone" name="phone" type="tel" className="input" autoComplete="tel" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="auth-password">Password</label>
            <input id="auth-password" name="password" type="password" className="input" required minLength={isRegister ? 6 : 1} autoComplete={isRegister ? "new-password" : "current-password"} />
            {isRegister && <p className="mt-1 text-xs text-muted">At least 6 characters.</p>}
          </div>
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700" role="alert">{error}</p>}
          <button className="btn btn-primary btn-block" disabled={loading}>{loading && <LoaderCircle className="size-4 animate-spin" />} {isRegister ? "Create account" : "Login"}</button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          {isRegister ? "Already have an account? " : "New here? "}
          <Link href={isRegister ? "/login" : "/register"} className="font-semibold text-primary">{isRegister ? "Login" : "Create an account"}</Link>
        </p>
        <p className="mt-2 text-center text-sm text-muted">You can also <Link href="/products" className="font-semibold text-secondary underline">order as a guest</Link>.</p>
      </motion.div>
    </div>
  );
}
