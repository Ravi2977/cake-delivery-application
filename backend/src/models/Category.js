const mongoose = require('mongoose');
const seoSchema = require('./seo');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: String,
    image: String,
    sortOrder: { type: Number, default: 0 },
    showOnHome: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    seo: seoSchema,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);
