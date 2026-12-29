import { cacheLife, cacheTag } from "next/cache";
import { ApiError } from "@/lib/api-client";
import { catalogService, contentService, builderService } from "@/services";
import type { ProductFilters, SiteSettings } from "@/types";

/**
 * Cached reads for Server Components.
 * Each function wraps a service call with `use cache`, so pages are served from the
 * prerendered shell and refreshed in the background about once a minute - changes
 * made in the admin panel show up on the site shortly after saving.
 */

/** Returns null instead of throwing when the item does not exist, so pages can call notFound(). */
async function orNull<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

export async function getSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("minutes");
  cacheTag("settings");
  return contentService.getSettings();
}

export async function getHomeSections() {
  "use cache";
  cacheLife("minutes");
  cacheTag("home");
  return contentService.getHomeSections();
}

export async function getCategories() {
  "use cache";
  cacheLife("minutes");
  cacheTag("categories");
  return catalogService.getCategories();
}

export async function getProducts(filters: ProductFilters) {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");
  return catalogService.getProducts(filters);
}

export async function getProduct(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("products");
  return orNull(catalogService.getProduct(slug));
}

export async function getBlogs(page = 1) {
  "use cache";
  cacheLife("minutes");
  cacheTag("blogs");
  return contentService.getBlogs({ page, limit: 9 });
}

export async function getBlog(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("blogs");
  return orNull(contentService.getBlog(slug));
}

export async function getStaticPage(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("pages");
  return orNull(contentService.getPage(slug));
}

export async function getBuilderData() {
  "use cache";
  cacheLife("minutes");
  cacheTag("builder");
  return builderService.getOptions();
}

export async function getSitemapData() {
  "use cache";
  cacheLife("hours");
  cacheTag("products", "categories", "blogs", "pages");
  return contentService.getSitemap();
}
