const mongoose = require('mongoose');
const seoSchema = require('./seo');

const variantSchema = new mongoose.Schema({
  label: { type: String, required: true }, // e.g. "500 g", "1 kg", "Pack of 6"
  price: { type: Number, required: true, min: 0 },
  mrp: { type: Number, min: 0 }, // optional strike-through price
  stock: { type: Number, default: 100, min: 0 },
  sku: String,
});

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    shortDescription: String,
    description: String, // rich text (HTML)
    images: [String],
    variants: { type: [variantSchema], validate: [(v) => v.length > 0, 'At least one variant is required'] },
    dietary: { type: String, enum: ['eggless', 'egg'], default: 'eggless' },
    ingredients: String,
    allergens: String,
    shelfLife: String,
    tags: [String],
    isFeatured: { type: Boolean, default: false },
    isBestseller: { type: Boolean, default: false },
    isAddon: { type: Boolean, default: false }, // candles, toppers etc. offered at checkout
    allowUrgent: { type: Boolean, default: true },
    allowCakeMessage: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    seo: seoSchema,
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

productSchema.index({ name: 'text', tags: 'text', shortDescription: 'text' });

productSchema.virtual('minPrice').get(function minPrice() {
  return this.variants?.length ? Math.min(...this.variants.map((v) => v.price)) : 0;
});

productSchema.virtual('inStock').get(function inStock() {
  return (this.variants || []).some((v) => v.stock > 0);
});

module.exports = mongoose.model('Product', productSchema);
