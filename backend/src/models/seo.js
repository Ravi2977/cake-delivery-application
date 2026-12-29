/**
 * SEO details shared by products, categories, blog posts and pages (Admin > ... > SEO section).
 * Every field is optional; the storefront falls back to the item's own name, description and image.
 */
module.exports = {
  title: String,
  description: String,
  keywords: [String],
  ogImage: String, // share preview image (WhatsApp / Facebook)
  canonical: String, // only when the same content lives at another URL
  noindex: { type: Boolean, default: false }, // hide from Google
  schema: String, // extra JSON-LD, added next to the automatic schema
};
