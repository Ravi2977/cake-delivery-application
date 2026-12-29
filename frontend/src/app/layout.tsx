import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans, Caveat } from "next/font/google";
import "./globals.css";
import { getCategories, getSettings } from "@/server/queries";
import { mediaUrl } from "@/lib/utils";
import { SITE_URL } from "@/lib/config";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { Toaster } from "@/components/layout/Toaster";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";

const heading = Fraunces({ variable: "--font-heading", subsets: ["latin"], display: "swap" });
const body = Plus_Jakarta_Sans({ variable: "--font-body", subsets: ["latin"], display: "swap" });
const hand = Caveat({ variable: "--font-hand", subsets: ["latin"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { general, seo } = await getSettings();
  // Share preview image: the one set in Admin > Settings > SEO, else the shop logo.
  const ogImage = mediaUrl(seo.ogImage || general.logo);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: seo.metaTitle || general.siteName, template: `%s | ${general.siteName}` },
    description: seo.metaDescription,
    keywords: seo.keywords?.length ? seo.keywords : undefined,
    verification: {
      google: seo.googleVerification || undefined,
      other: seo.bingVerification ? { "msvalidate.01": seo.bingVerification } : undefined,
    },
    icons: general.favicon ? { icon: mediaUrl(general.favicon) } : undefined,
    openGraph: { siteName: general.siteName, type: "website", images: ogImage ? [ogImage] : undefined },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#4a2c2a" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const { theme } = settings;

  // Colours chosen in the admin panel drive the whole design through CSS variables.
  const brand = {
    "--brand-primary": theme.primary,
    "--brand-secondary": theme.secondary,
    "--brand-accent": theme.accent,
    "--brand-bg": theme.background,
    "--brand-surface": theme.surface,
  } as React.CSSProperties;

  return (
    <html lang="en" className={`${heading.variable} ${body.variable} ${hand.variable}`} style={brand}>
      <body className="flex min-h-screen flex-col">
        <Header settings={settings} categories={categories} />
        <main className="flex-1">{children}</main>
        <Footer settings={settings} categories={categories} />
        <CartDrawer />
        <Toaster />
        <WhatsAppButton number={settings.general.whatsapp} siteName={settings.general.siteName} />
      </body>
    </html>
  );
}
