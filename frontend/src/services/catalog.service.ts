import { api } from "@/lib/api-client";
import type { Category, PincodeCheck, Product, ProductDetail, ProductFilters } from "@/types";

/** Categories, products, reviews and delivery availability. */
export const catalogService = {
  getCategories: async () => (await api.get<Category[]>("/categories", { anonymous: true })).data,

  getCategory: async (slug: string) => (await api.get<Category>(`/categories/${encodeURIComponent(slug)}`, { anonymous: true })).data,

  /** Returns `{ data, meta }` so callers can paginate. */
  getProducts: (filters: ProductFilters = {}) => api.get<Product[]>("/products", { query: { ...filters }, anonymous: true }),

  getProduct: async (slug: string) => (await api.get<ProductDetail>(`/products/${encodeURIComponent(slug)}`, { anonymous: true })).data,

  /** Small extras offered in the cart: candles, toppers ... */
  getAddons: async () => (await api.get<Product[]>("/products", { query: { addon: true, limit: 12 }, anonymous: true })).data,

  submitReview: async (slug: string, body: { name?: string; rating: number; comment?: string }) =>
    (await api.post<{ message: string }>(`/products/${encodeURIComponent(slug)}/reviews`, body)).data,

  checkPincode: async (pincode: string) => (await api.get<PincodeCheck>(`/delivery/check/${encodeURIComponent(pincode)}`, { anonymous: true })).data,
};
