import { api } from "@/lib/api-client";
import type { BlogPost, HomeSection, SitemapData, SiteSettings, StaticPage, Testimonial } from "@/types";

/** Site-wide content managed from the admin panel. */
export const contentService = {
  getSettings: async () => (await api.get<SiteSettings>("/settings", { anonymous: true })).data,

  getHomeSections: async () => (await api.get<HomeSection[]>("/home", { anonymous: true })).data,

  getBlogs: (params: { page?: number; limit?: number; tag?: string } = {}) => api.get<BlogPost[]>("/blogs", { query: params, anonymous: true }),

  getBlog: async (slug: string) => (await api.get<{ blog: BlogPost; recent: BlogPost[] }>(`/blogs/${encodeURIComponent(slug)}`, { anonymous: true })).data,

  getPage: async (slug: string) => (await api.get<StaticPage>(`/pages/${encodeURIComponent(slug)}`, { anonymous: true })).data,

  getSitemap: async () => (await api.get<SitemapData>("/sitemap", { anonymous: true })).data,

  getTestimonials: async () => (await api.get<Testimonial[]>("/testimonials", { anonymous: true })).data,

  sendContactMessage: async (body: { name: string; email?: string; phone?: string; subject?: string; message: string }) =>
    (await api.post<{ message: string }>("/contact", body, { anonymous: true })).data,
};
