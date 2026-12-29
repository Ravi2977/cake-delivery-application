import type { Metadata } from "next";
import { SITE_URL } from "./config";
import { mediaUrl } from "./utils";
import type { Seo } from "@/types";

/** Absolute URL on this website for a path like "/products/cake". */
export const siteUrl = (path = "/") => (/^https?:\/\//i.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`);

interface SeoFallback {
  /** Used when the admin left the meta title empty. */
  title: string;
  description?: string;
  /** Main image of the item, used when no share image is set. */
  image?: string;
  /** Path of this page, e.g. "/blog/my-post" - becomes the canonical URL. */
  path: string;
  siteName: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
}

/**
 * Page metadata from the SEO details saved in the admin panel, falling back to the item's own
 * name / description / image for anything left blank.
 */
export function seoMetadata(seo: Seo | undefined, fb: SeoFallback): Metadata {
  const title = seo?.title?.trim() || fb.title;
  const description = seo?.description?.trim() || fb.description?.trim() || undefined;
  const image = mediaUrl(seo?.ogImage || fb.image);
  const images = image ? [image] : undefined;
  const url = siteUrl(fb.path);
  const shared = { title, description, url, siteName: fb.siteName, images };

  return {
    title,
    description,
    keywords: seo?.keywords?.length ? seo.keywords : undefined,
    alternates: { canonical: seo?.canonical?.trim() || url },
    robots: seo?.noindex ? { index: false, follow: true } : undefined,
    openGraph:
      fb.type === "article"
        ? { ...shared, type: "article", publishedTime: fb.publishedTime, modifiedTime: fb.modifiedTime, authors: fb.authors }
        : { ...shared, type: "website" },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images },
  };
}

/** BreadcrumbList schema from [label, path] pairs, starting at the home page. */
export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: siteUrl(item.path) })),
  };
}
