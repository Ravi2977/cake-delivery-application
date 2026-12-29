const mongoose = require('mongoose');

/**
 * One selectable choice in the "Build your own cake" builder.
 * Price is either a fixed amount or a per-kg rate (multiplied by the chosen size's weight).
 */
const TYPES = ['shape', 'size', 'flavour', 'filling', 'frosting', 'colour', 'topping'];

const cakeOptionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: TYPES, required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: String, // used by the frontend preview, e.g. shape: round | square | heart; topping: cherries | sprinkles
    description: String,
    priceType: { type: String, enum: ['fixed', 'perKg'], default: 'fixed' },
    price: { type: Number, default: 0, min: 0 },
    weightKg: { type: Number, min: 0 }, // only for type "size"
    serves: String, // only for type "size", e.g. "8-10 people"
    tiers: { type: Number, default: 1 }, // only for type "shape"
    colorHex: String, // preview colour for flavour / frosting / colour
    image: String,
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

cakeOptionSchema.statics.TYPES = TYPES;

module.exports = mongoose.model('CakeOption', cakeOptionSchema);
