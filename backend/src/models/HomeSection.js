const mongoose = require('mongoose');

/** A block on the landing page. Admin can reorder, toggle and edit each one. */
const TYPES = ['hero', 'categories', 'products', 'builder_cta', 'offer_banner', 'story', 'features', 'testimonials', 'blogs', 'gallery', 'custom_html'];

const homeSectionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: TYPES, required: true },
    name: { type: String, required: true }, // internal label shown in admin
    title: String,
    subtitle: String,
    data: { type: mongoose.Schema.Types.Mixed, default: {} }, // type-specific content
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, minimize: false }
);

homeSectionSchema.statics.TYPES = TYPES;

module.exports = mongoose.model('HomeSection', homeSectionSchema);
