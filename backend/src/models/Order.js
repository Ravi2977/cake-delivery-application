const mongoose = require('mongoose');

const STATUSES = [
  'pending_approval', // custom cake waiting for the shop to confirm design/price
  'pending_payment', // online payment not completed yet
  'placed',
  'confirmed',
  'baking',
  'ready', // ready for pickup / dispatch
  'out_for_delivery',
  'delivered',
  'cancelled',
  'rejected',
];

const itemSchema = new mongoose.Schema({
  type: { type: String, enum: ['product', 'custom'], default: 'product' },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
  variantId: mongoose.Schema.Types.ObjectId,
  name: { type: String, required: true },
  variantLabel: String,
  image: String,
  price: { type: Number, required: true }, // unit price at time of order
  qty: { type: Number, required: true, min: 1 },
  cakeMessage: String,
  // Only for type "custom": a snapshot of what the customer designed
  custom: {
    weightKg: Number,
    selections: [{ type: { type: String }, name: String, code: String, colorHex: String, amount: Number }],
    designFee: Number,
    referenceImage: String,
    notes: String,
  },
});

const orderSchema = new mongoose.Schema(
  {
    orderNo: { type: String, required: true, unique: true },
    accessToken: { type: String, required: true, select: false }, // lets a guest view / pay their order
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    customer: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      email: String,
    },
    fulfilment: { type: String, enum: ['delivery', 'pickup'], required: true },
    address: { line1: String, line2: String, landmark: String, city: String, pincode: String },
    slot: { date: { type: String, required: true }, label: String, start: String }, // date as YYYY-MM-DD
    isUrgent: { type: Boolean, default: false },
    items: [itemSchema],
    charges: {
      subtotal: { type: Number, default: 0 },
      delivery: { type: Number, default: 0 },
      slot: { type: Number, default: 0 },
      urgent: { type: Number, default: 0 },
      discount: { type: Number, default: 0 },
      tax: { type: Number, default: 0 },
      adjustment: { type: Number, default: 0 }, // admin adjustment after reviewing a custom cake
      total: { type: Number, default: 0 },
    },
    couponCode: String,
    payment: {
      method: { type: String, enum: ['razorpay', 'cod'], required: true },
      // full = whole amount online; partial = advance online, balance on delivery / pickup (or online later)
      plan: { type: String, enum: ['full', 'partial'], default: 'full' },
      status: { type: String, enum: ['pending', 'partially_paid', 'paid', 'failed', 'refund_pending', 'refunded'], default: 'pending' },
      advancePercent: Number, // only for plan "partial"
      advanceAmount: { type: Number, default: 0 }, // only for plan "partial"
      amountPaid: { type: Number, default: 0 },
      razorpayOrderId: String, // the Razorpay order of the current payment attempt
      razorpayOrderAmount: Number, // rupees requested in that attempt
      razorpayPaymentId: String,
      transactions: [{ razorpayOrderId: String, razorpayPaymentId: String, amount: Number, at: { type: Date, default: Date.now } }],
      paidAt: Date,
    },
    status: { type: String, enum: STATUSES, default: 'placed', index: true },
    statusHistory: [{ status: String, note: String, by: String, at: { type: Date, default: Date.now } }],
    customerNote: String,
    adminNote: String,
    termsAccepted: { type: Boolean, default: false },
    stockDeducted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

orderSchema.index({ 'slot.date': 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Order', orderSchema);
