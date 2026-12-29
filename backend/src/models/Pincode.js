const mongoose = require('mongoose');

/** A pincode the shop delivers to. Anything not listed here is pickup-only. */
const pincodeSchema = new mongoose.Schema(
  {
    pincode: { type: String, required: true, unique: true, trim: true },
    area: String,
    deliveryCharge: { type: Number, default: 0, min: 0 },
    minOrder: { type: Number, default: 0, min: 0 },
    freeDeliveryAbove: { type: Number, default: 0, min: 0 }, // 0 = never free
    allowUrgent: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Pincode', pincodeSchema);
