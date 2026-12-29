const mongoose = require('mongoose');
const seoSchema = require('./seo');

/** Static content pages: About, Privacy, Terms, Refund policy ... */
const pageSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    content: String,
    showInFooter: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    seo: seoSchema,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Page', pageSchema);
