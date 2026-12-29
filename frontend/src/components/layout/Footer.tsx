import Link from "next/link";
import { CakeSlice, Clock, Mail, MapPin, Phone } from "lucide-react";
import type { Category, SiteSettings } from "@/types";

interface Props {
  settings: SiteSettings;
  categories: Category[];
}

/** Simple line icons for the social links (the icon library does not ship brand logos). */
const SOCIAL_ICONS: Record<string, React.ReactNode> = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
    </>
  ),
  facebook: <path d="M14 8.5V7c0-.8.5-1.5 1.5-1.5H17V3h-2.5A3.5 3.5 0 0 0 11 6.5v2H8.5V11H11v10h3V11h2.5l.5-2.5z" />,
  youtube: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="M10 9.5v5l4.5-2.5z" fill="currentColor" />
    </>
  ),
};

export function Footer({ settings, categories }: Props) {
  const { general, footerPages, builder } = settings;
  const socials = Object.entries(general.social || {}).filter(([name, url]) => url && SOCIAL_ICONS[name]);
  const shopCategories = categories.filter((c) => c.showOnHome !== false).slice(0, 6);

  return (
    <footer className="relative mt-16 bg-secondary pb-24 text-white/75 lg:pb-0">
      {/* Scalloped "icing" edge */}
      <svg className="absolute -top-px left-0 h-6 w-full -translate-y-full text-secondary" viewBox="0 0 1200 24" preserveAspectRatio="none" aria-hidden>
        <path fill="currentColor" d="M0 24V12c25 0 25-12 50-12s25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12 25-12 50-12 25 12 50 12v12z" />
      </svg>

      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-2xl bg-linear-to-br from-primary to-accent text-white">
              <CakeSlice className="size-5" />
            </span>
            <span className="font-display text-xl font-semibold text-white">{general.siteName}</span>
          </div>
          <p className="mt-4 max-w-sm leading-relaxed">{general.footerText}</p>
          {socials.length > 0 && (
            <div className="mt-5 flex gap-2">
              {socials.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer" aria-label={name} className="grid size-10 place-items-center rounded-full bg-white/10 text-white transition-all hover:-translate-y-1 hover:bg-primary">
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    {SOCIAL_ICONS[name]}
                  </svg>
                </a>
              ))}
            </div>
          )}
        </div>

        <div>
          <h3 className="mb-4 text-lg font-semibold text-white">Shop</h3>
          <ul className="space-y-2.5">
            {shopCategories.map((c) => (
              <li key={c._id}>
                <Link href={`/products?category=${c.slug}`} className="transition-colors hover:text-white">
                  {c.name}
                </Link>
              </li>
            ))}
            {builder.enabled && (
              <li>
                <Link href="/build-your-cake" className="font-semibold text-accent transition-colors hover:text-white">
                  Build Your Own Cake
                </Link>
              </li>
            )}
          </ul>
        </div>

        <div>
          <h3 className="mb-4 text-lg font-semibold text-white">Help</h3>
          <ul className="space-y-2.5">
            <li><Link href="/track" className="transition-colors hover:text-white">Track your order</Link></li>
            <li><Link href="/contact" className="transition-colors hover:text-white">Contact us</Link></li>
            <li><Link href="/blog" className="transition-colors hover:text-white">Blog</Link></li>
            {footerPages.map((page) => (
              <li key={page.slug}>
                <Link href={`/p/${page.slug}`} className="transition-colors hover:text-white">
                  {page.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-4 text-lg font-semibold text-white">Visit us</h3>
          <ul className="space-y-3">
            <li className="flex gap-3"><MapPin className="mt-0.5 size-5 shrink-0 text-accent" /> <span className="whitespace-pre-line">{general.address}</span></li>
            <li className="flex gap-3"><Clock className="mt-0.5 size-5 shrink-0 text-accent" /> <span className="whitespace-pre-line">{general.openingHours}</span></li>
            <li className="flex gap-3"><Phone className="mt-0.5 size-5 shrink-0 text-accent" /> <a href={`tel:${general.phone.replace(/\s/g, "")}`} className="hover:text-white">{general.phone}</a></li>
            {general.email && <li className="flex gap-3"><Mail className="mt-0.5 size-5 shrink-0 text-accent" /> <a href={`mailto:${general.email}`} className="break-all hover:text-white">{general.email}</a></li>}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-sm sm:flex-row">
          <p>&copy; {general.siteName}. All rights reserved.</p>
          <p className="text-white/50">
            {[general.fssai && `FSSAI Lic. No. ${general.fssai}`, general.gstin && `GSTIN ${general.gstin}`].filter(Boolean).join("  |  ")}
          </p>
        </div>
      </div>
    </footer>
  );
}
