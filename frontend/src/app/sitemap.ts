import type { MetadataRoute } from "next";
import { getSettings, getSitemapData } from "@/server/queries";
import { siteUrl } from "@/lib/seo";
import { mediaUrl } from "@/lib/utils";

const images = (...list: (string | undefined)[]) => {
  const urls = list.filter(Boolean).map((i) => mediaUrl(i));
  return urls.length ? urls : undefined;
};

/**
 * /sitemap.xml - every page Google should know about: shop pages, categories, products,
 * blog posts and content pages. Items marked "Hide from Google" in the admin panel are left out.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [data, settings] = await Promise.all([getSitemapData(), getSettings()]);
  const latest = data.products[0]?.updatedAt;

  return [
    { url: siteUrl("/"), lastModified: latest, changeFrequency: "daily", priority: 1 },
    { url: siteUrl("/products"), lastModified: latest, changeFrequency: "daily", priority: 0.9 },
    ...(settings.builder.enabled ? [{ url: siteUrl("/build-your-cake"), changeFrequency: "monthly" as const, priority: 0.8 }] : []),
    { url: siteUrl("/blog"), lastModified: data.blogs[0]?.updatedAt, changeFrequency: "weekly", priority: 0.6 },
    { url: siteUrl("/contact"), changeFrequency: "yearly", priority: 0.4 },

    ...data.categories.map((c) => ({
      url: siteUrl(`/products?category=${encodeURIComponent(c.slug)}`),
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: images(c.image),
    })),
    ...data.products.map((p) => ({
      url: siteUrl(`/products/${encodeURIComponent(p.slug)}`),
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
      images: images(...(p.images ?? []).slice(0, 5)),
    })),
    ...data.blogs.map((b) => ({
      url: siteUrl(`/blog/${encodeURIComponent(b.slug)}`),
      lastModified: b.updatedAt || b.publishedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
      images: images(b.coverImage),
    })),
    ...data.pages.map((p) => ({
      url: siteUrl(`/p/${encodeURIComponent(p.slug)}`),
      lastModified: p.updatedAt,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
