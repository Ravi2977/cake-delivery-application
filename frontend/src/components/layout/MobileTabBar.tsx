"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ShoppingBag, Store, User, WandSparkles } from "lucide-react";
import { selectCount, useCartStore } from "@/store/cart.store";
import { useAuthStore } from "@/store/auth.store";
import { useUiStore } from "@/store/ui.store";
import { useHydrated } from "@/hooks/use-hydrated";

interface Props {
  builderOn: boolean;
  pathname?: string;
}

/** Pages with their own sticky action bar - the tab bar would cover it. */
const HIDDEN_ON = ["/checkout", "/build-your-cake"];

function Bar({ builderOn, pathname = "" }: Props) {
  const hydrated = useHydrated();
  const count = useCartStore(selectCount);
  const user = useAuthStore((s) => s.user);
  const openCart = useUiStore((s) => s.openCart);

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const item = "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition-colors";
  const tone = (on: boolean) => (on ? "text-primary" : "text-muted");

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden" aria-label="Quick links">
      <div className="flex items-end">
        <Link href="/" className={`${item} ${tone(active("/"))}`}>
          <Home className="size-5" /> Home
        </Link>
        <Link href="/products" className={`${item} ${tone(active("/products"))}`}>
          <Store className="size-5" /> Shop
        </Link>
        {builderOn && (
          <Link href="/build-your-cake" className={`${item} text-primary`}>
            <span className="-mt-6 grid size-12 place-items-center rounded-full bg-linear-to-br from-primary to-accent text-white shadow-lg shadow-primary/40 ring-4 ring-cream">
              <WandSparkles className="size-5" />
            </span>
            Build Cake
          </Link>
        )}
        <button className={`${item} ${tone(false)} relative`} onClick={openCart}>
          <span className="relative">
            <ShoppingBag className="size-5" />
            {hydrated && count > 0 && <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">{count}</span>}
          </span>
          Cart
        </button>
        <Link href={hydrated && user ? "/account" : "/login"} className={`${item} ${tone(active("/account") || active("/login"))}`}>
          <User className="size-5" /> {hydrated && user ? "Account" : "Login"}
        </Link>
      </div>
    </nav>
  );
}

/** Bottom navigation for phones, like a native app. */
export function MobileTabBar({ builderOn }: Props) {
  return <Bar builderOn={builderOn} pathname={usePathname()} />;
}

/** Shown in the prerendered shell before the current path is known. */
export function MobileTabBarFallback({ builderOn }: Props) {
  return <Bar builderOn={builderOn} />;
}
