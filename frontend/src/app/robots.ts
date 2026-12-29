import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

/** /robots.txt - lets search engines crawl the shop, keeps them out of private pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Customer-only pages and search results have nothing worth indexing.
      disallow: ["/cart", "/checkout", "/account", "/login", "/register", "/order/", "/track", "/*?*search="],
    },
    sitemap: siteUrl("/sitemap.xml"),
  };
}
