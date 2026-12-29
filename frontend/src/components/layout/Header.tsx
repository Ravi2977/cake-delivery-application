"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CakeSlice, ChevronDown, Menu, PackageCheck, Phone, Search, ShoppingBag, User, WandSparkles, X } from "lucide-react";
import { selectCount, useCartStore } from "@/store/cart.store";
import { useAuthStore } from "@/store/auth.store";
import { useUiStore } from "@/store/ui.store";
import { useHydrated } from "@/hooks/use-hydrated";
import { mediaUrl } from "@/lib/utils";
import type { Category, SiteSettings } from "@/types";
import { MobileTabBar, MobileTabBarFallback } from "./MobileTabBar";

interface Props {
  settings: SiteSettings;
  categories: Category[];
}

const NAV = [
  { href: "/products", label: "Shop" },
  { href: "/blog", label: "Blog" },
  { href: "/track", label: "Track Order" },
  { href: "/contact", label: "Contact" },
];

function Announcement({ text }: { text: string }) {
  const messages = text.split("|").map((m) => m.trim()).filter(Boolean);
  if (!messages.length) return null;
  // The list is rendered twice so the marquee loops seamlessly.
  const row = [...messages, ...messages, ...messages, ...messages];
  return (
    <div className="overflow-hidden bg-secondary text-xs font-medium text-white/90 sm:text-sm">
      <div className="flex w-max animate-marquee gap-10 py-2 whitespace-nowrap hover:[animation-play-state:paused]">
        {[...row, ...row].map((message, i) => (
          <span key={i} className="flex items-center gap-10">
            {message} <span className="text-accent">&#10022;</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Logo({ settings }: { settings: SiteSettings }) {
  const { logo, siteName } = settings.general;
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label={`${siteName} home`}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl(logo)} alt={siteName} className="h-10 w-auto md:h-12" />
      ) : (
        <>
          <span className="grid size-10 place-items-center rounded-2xl bg-linear-to-br from-primary to-accent text-white shadow-lg shadow-primary/30">
            <CakeSlice className="size-5" />
          </span>
          <span className="font-display text-lg leading-none font-semibold text-secondary sm:text-xl">{siteName}</span>
        </>
      )}
    </Link>
  );
}

export function Header({ settings, categories }: Props) {
  const router = useRouter();
  const hydrated = useHydrated();
  const count = useCartStore(selectCount);
  const user = useAuthStore((s) => s.user);
  const refreshUser = useAuthStore((s) => s.refresh);
  const { openCart, menuOpen, setMenuOpen } = useUiStore();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const shopCategories = categories.filter((c) => c.showOnHome !== false);
  const builderOn = settings.builder.enabled;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Confirm the saved login is still valid once per visit.
  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const onSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") || "").trim();
    setSearchOpen(false);
    setMenuOpen(false);
    router.push(q ? `/products?search=${encodeURIComponent(q)}` : "/products");
  };

  return (
    <>
      {settings.theme.announcementEnabled && <Announcement text={settings.theme.announcement} />}
      {!settings.order.shopOpen && <div className="bg-accent px-4 py-2 text-center text-sm font-semibold text-secondary">{settings.order.closedMessage}</div>}

      <header className={`sticky top-0 z-40 border-b transition-all duration-300 ${scrolled ? "border-line bg-cream/90 shadow-soft backdrop-blur-lg" : "border-transparent bg-cream"}`}>
        <div className="container-page flex h-16 items-center gap-3 md:h-20">
          <button className="-ml-2 grid size-10 place-items-center rounded-full text-secondary hover:bg-secondary/5 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu className="size-6" />
          </button>

          <Logo settings={settings} />

          <nav className="ml-8 hidden items-center gap-1 lg:flex" aria-label="Main">
            <div className="group relative">
              <Link href="/products" className="flex items-center gap-1 rounded-full px-4 py-2 font-medium text-secondary/80 transition-colors hover:bg-secondary/5 hover:text-secondary">
                Shop <ChevronDown className="size-4 transition-transform group-hover:rotate-180" />
              </Link>
              <div className="invisible absolute top-full left-0 z-50 w-64 translate-y-2 pt-2 opacity-0 transition-all duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                <div className="card p-2">
                  {shopCategories.map((c) => (
                    <Link key={c._id} href={`/products?category=${c.slug}`} className="block rounded-xl px-3 py-2.5 font-medium text-secondary/80 transition-colors hover:bg-primary/8 hover:text-primary">
                      {c.name}
                    </Link>
                  ))}
                  <Link href="/products" className="mt-1 block rounded-xl border-t border-line px-3 py-2.5 font-semibold text-primary">
                    View everything
                  </Link>
                </div>
              </div>
            </div>
            {NAV.slice(1).map((item) => (
              <Link key={item.href} href={item.href} className="rounded-full px-4 py-2 font-medium whitespace-nowrap text-secondary/80 transition-colors hover:bg-secondary/5 hover:text-secondary">
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {builderOn && (
              <Link href="/build-your-cake" className="btn btn-primary btn-sm mr-1 hidden md:inline-flex">
                <WandSparkles className="size-4" /> Build Your Cake
              </Link>
            )}
            <button className="grid size-10 place-items-center rounded-full text-secondary hover:bg-secondary/5" onClick={() => setSearchOpen((v) => !v)} aria-label="Search" aria-expanded={searchOpen}>
              {searchOpen ? <X className="size-5" /> : <Search className="size-5" />}
            </button>
            <Link href={hydrated && user ? "/account" : "/login"} className="hidden size-10 place-items-center rounded-full text-secondary hover:bg-secondary/5 sm:grid" aria-label={hydrated && user ? "My account" : "Login"}>
              {hydrated && user ? <span className="grid size-8 place-items-center rounded-full bg-secondary text-sm font-bold text-white">{user.name.charAt(0).toUpperCase()}</span> : <User className="size-5" />}
            </Link>
            <button className="relative grid size-10 place-items-center rounded-full text-secondary hover:bg-secondary/5" onClick={openCart} aria-label={`Cart, ${hydrated ? count : 0} items`}>
              <ShoppingBag className="size-5" />
              <AnimatePresence>
                {hydrated && count > 0 && (
                  <motion.span key={count} initial={{ scale: 0.4 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18 }} className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-white">
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {searchOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-line bg-cream">
              <form onSubmit={onSearch} className="container-page flex gap-2 py-3" role="search">
                <input name="q" className="input" placeholder="Search cakes, cookies, namkeen..." autoFocus aria-label="Search products" />
                <button className="btn btn-primary shrink-0" type="submit">
                  <Search className="size-4" /> <span className="hidden sm:inline">Search</span>
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile menu drawer */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-secondary/50 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenuOpen(false)} />
            <motion.aside className="fixed inset-y-0 left-0 z-50 flex w-[86%] max-w-sm flex-col bg-cream shadow-lift lg:hidden" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 320, damping: 34 }} aria-label="Menu">
              <div className="flex items-center justify-between border-b border-line p-4">
                <Logo settings={settings} />
                <button className="grid size-10 place-items-center rounded-full hover:bg-secondary/5" onClick={() => setMenuOpen(false)} aria-label="Close menu">
                  <X className="size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4" onClick={(e) => (e.target as HTMLElement).closest("a") && setMenuOpen(false)}>
                {builderOn && (
                  <Link href="/build-your-cake" className="mb-4 flex items-center gap-3 rounded-2xl bg-linear-to-r from-primary to-accent p-4 font-semibold text-white">
                    <WandSparkles className="size-5" /> Build Your Own Cake
                  </Link>
                )}
                <p className="mb-1 px-2 text-xs font-bold tracking-widest text-muted uppercase">Shop</p>
                {shopCategories.map((c, i) => (
                  <motion.div key={c._id} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.04 * i + 0.1 }}>
                    <Link href={`/products?category=${c.slug}`} className="block rounded-xl px-2 py-3 text-lg font-medium text-secondary active:bg-primary/8">
                      {c.name}
                    </Link>
                  </motion.div>
                ))}
                <Link href="/products" className="block rounded-xl px-2 py-3 text-lg font-semibold text-primary">
                  All products
                </Link>
                <hr className="my-3 border-line" />
                {NAV.slice(1).map((item) => (
                  <Link key={item.href} href={item.href} className="flex items-center gap-2 rounded-xl px-2 py-3 font-medium text-secondary">
                    {item.href === "/track" && <PackageCheck className="size-4" />} {item.label}
                  </Link>
                ))}
                <Link href={hydrated && user ? "/account" : "/login"} className="flex items-center gap-2 rounded-xl px-2 py-3 font-medium text-secondary">
                  <User className="size-4" /> {hydrated && user ? "My account" : "Login / Sign up"}
                </Link>
              </div>
              <a href={`tel:${settings.general.phone.replace(/\s/g, "")}`} className="flex items-center justify-center gap-2 border-t border-line p-4 font-semibold text-secondary">
                <Phone className="size-4" /> {settings.general.phone}
              </a>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <Suspense fallback={<MobileTabBarFallback builderOn={builderOn} />}>
        <MobileTabBar builderOn={builderOn} />
      </Suspense>
    </>
  );
}
