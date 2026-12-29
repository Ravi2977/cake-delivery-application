"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Bell, ChevronRight, LoaderCircle, LogOut, Package, UserRound } from "lucide-react";
import { authService, orderService } from "@/services";
import { useAuthStore } from "@/store/auth.store";
import { useUiStore } from "@/store/ui.store";
import { useHydrated } from "@/hooks/use-hydrated";
import { errorMessage, formatDate, formatPrice } from "@/lib/utils";
import type { Order, UserNotification } from "@/types";

type Tab = "orders" | "notifications" | "profile";

/** Customer account: order history, notifications and profile. */
export function AccountView() {
  const router = useRouter();
  const hydrated = useHydrated();
  const { user, token, setUser, logout } = useAuthStore();
  const toast = useUiStore((s) => s.toast);
  const [tab, setTab] = useState<Tab>("orders");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    if (!token) return router.replace("/login?next=/account");
    let cancelled = false;
    orderService.getMine().then(({ data }) => !cancelled && setOrders(data)).catch(() => !cancelled && setOrders([]));
    authService.getNotifications().then((res) => { if (!cancelled) { setNotifications(res.items); setUnread(res.unread); } }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hydrated, token, router]);

  if (!hydrated || !user) return <div className="container-page space-y-4 py-10"><div className="skeleton h-24" /><div className="skeleton h-72" /></div>;

  const openNotifications = () => {
    setTab("notifications");
    if (unread > 0) {
      setUnread(0);
      authService.markNotificationsRead().catch(() => {});
    }
  };

  const saveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setSaving(true);
    try {
      setUser(await authService.updateProfile({ name: form.name.trim(), phone: form.phone.trim(), ...(form.password ? { password: form.password, currentPassword: form.currentPassword } : {}) }));
      toast("Profile updated");
      e.currentTarget?.reset?.();
    } catch (err) {
      toast(errorMessage(err), "error");
    }
    setSaving(false);
  };

  const tabs: { key: Tab; label: string; icon: typeof Package; onClick: () => void }[] = [
    { key: "orders", label: "My orders", icon: Package, onClick: () => setTab("orders") },
    { key: "notifications", label: "Notifications", icon: Bell, onClick: openNotifications },
    { key: "profile", label: "Profile", icon: UserRound, onClick: () => setTab("profile") },
  ];

  return (
    <div className="container-page max-w-4xl py-6 md:py-10">
      <div className="card flex flex-wrap items-center gap-4 p-5 sm:p-6">
        <span className="grid size-14 place-items-center rounded-full bg-linear-to-br from-primary to-accent font-display text-2xl font-semibold text-white">{user.name.charAt(0).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold">Hi, {user.name.split(" ")[0]}</h1>
          <p className="truncate text-muted">{user.email}</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => { logout(); router.push("/"); }}><LogOut className="size-4" /> Logout</button>
      </div>

      <div className="my-5 flex gap-2 overflow-x-auto no-scrollbar" role="tablist">
        {tabs.map(({ key, label, icon: Icon, onClick }) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={onClick} className={`chip !py-2.5 ${tab === key ? "chip-active" : ""}`}>
            <Icon className="size-4" /> {label}
            {key === "notifications" && unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] text-white">{unread}</span>}
          </button>
        ))}
      </div>

      {tab === "orders" &&
        (orders === null ? (
          <div className="space-y-3"><div className="skeleton h-24" /><div className="skeleton h-24" /></div>
        ) : orders.length === 0 ? (
          <div className="card p-10 text-center">
            <Package className="mx-auto size-10 text-primary/50" />
            <h2 className="mt-3 text-xl font-semibold">No orders yet</h2>
            <p className="mt-1 text-muted">Your orders will appear here.</p>
            <Link href="/products" className="btn btn-primary mt-5">Start shopping</Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {orders.map((order) => (
              <li key={order._id}>
                <Link href={`/order/${order.orderNo}`} className="card flex items-center gap-4 p-4 transition-all hover:-translate-y-0.5 hover:shadow-lift sm:p-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-secondary">{order.orderNo}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${["cancelled", "rejected"].includes(order.status) ? "bg-red-100 text-red-700" : order.status === "delivered" ? "bg-veg/15 text-veg" : "bg-primary/10 text-primary"}`}>{order.statusLabel}</span>
                    </div>
                    <p className="mt-1 truncate text-sm text-muted">{order.items.map((i) => `${i.name} x ${i.qty}`).join(", ")}</p>
                    <p className="text-sm text-muted">{formatDate(order.createdAt)} &middot; <span className="font-semibold text-secondary">{formatPrice(order.charges.total)}</span></p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        ))}

      {tab === "notifications" &&
        (notifications.length === 0 ? (
          <p className="card p-8 text-center text-muted">No notifications yet. Order updates will appear here.</p>
        ) : (
          <ul className="card divide-y divide-line">
            {notifications.map((n) => {
              const body = (
                <>
                  <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Bell className="size-4" /></span>
                  <span className="min-w-0 flex-1"><span className="block font-semibold text-secondary">{n.title}</span>{n.message && <span className="block text-sm text-muted">{n.message}</span>}<span className="block text-xs text-muted">{formatDate(n.createdAt, true)}</span></span>
                </>
              );
              return <li key={n._id}>{n.link ? <Link href={n.link} className="flex gap-3 p-4 hover:bg-primary/5">{body}</Link> : <div className="flex gap-3 p-4">{body}</div>}</li>;
            })}
          </ul>
        ))}

      {tab === "profile" && (
        <form onSubmit={saveProfile} className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <div>
            <label className="label" htmlFor="acc-name">Full name</label>
            <input id="acc-name" name="name" className="input" defaultValue={user.name} required minLength={2} />
          </div>
          <div>
            <label className="label" htmlFor="acc-phone">Phone</label>
            <input id="acc-phone" name="phone" type="tel" className="input" defaultValue={user.phone || ""} />
          </div>
          <p className="border-t border-line pt-4 font-semibold text-secondary sm:col-span-2">Change password <span className="font-normal text-muted">(leave blank to keep it)</span></p>
          <div>
            <label className="label" htmlFor="acc-current">Current password</label>
            <input id="acc-current" name="currentPassword" type="password" className="input" autoComplete="current-password" />
          </div>
          <div>
            <label className="label" htmlFor="acc-new">New password</label>
            <input id="acc-new" name="password" type="password" className="input" minLength={6} autoComplete="new-password" />
          </div>
          <div className="sm:col-span-2"><button className="btn btn-primary" disabled={saving}>{saving && <LoaderCircle className="size-4 animate-spin" />} Save changes</button></div>
        </form>
      )}
    </div>
  );
}
