const crypto = require('crypto');
const Razorpay = require('razorpay');
const settings = require('./settings.service');
const { ApiError } = require('../utils/http');

async function getConfig() {
  const p = await settings.get('payment');
  if (!p.razorpayEnabled || !p.razorpayKeyId || !p.razorpayKeySecret) {
    throw ApiError.badRequest('Online payment is not available right now');
  }
  return p;
}

/** Create a Razorpay order for the given amount in rupees. */
async function createOrder(amountRupees, receipt) {
  const p = await getConfig();
  const client = new Razorpay({ key_id: p.razorpayKeyId, key_secret: p.razorpayKeySecret });
  const rzpOrder = await client.orders.create({ amount: Math.round(amountRupees * 100), currency: 'INR', receipt });
  return { razorpayOrderId: rzpOrder.id, amount: rzpOrder.amount, currency: rzpOrder.currency, keyId: p.razorpayKeyId };
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Verify the signature Razorpay Checkout returns to the browser after a payment. */
async function verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, signature }) {
  const p = await getConfig();
  const expected = crypto.createHmac('sha256', p.razorpayKeySecret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
  return safeEqual(expected, signature);
}

/** Verify a webhook call using the raw request body. */
async function verifyWebhookSignature(rawBody, signature) {
  const p = await settings.get('payment');
  if (!p.razorpayWebhookSecret || !signature) return false;
  const expected = crypto.createHmac('sha256', p.razorpayWebhookSecret).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

module.exports = { createOrder, verifyPaymentSignature, verifyWebhookSignature };
