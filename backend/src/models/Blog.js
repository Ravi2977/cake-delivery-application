const mongoose = require('mongoose');
const seoSchema = require('./seo');

const blogSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    excerpt: String,
    content: String, // rich text (HTML)
    coverImage: String,
    author: { type: String, default: 'Team' },
    tags: [String],
    isPublished: { type: Boolean, default: true },
    publishedAt: { type: Date, default: Date.now },
    seo: seoSchema,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Blog', blogSchema);
