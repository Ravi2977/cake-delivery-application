const crypto = require('crypto');
const { Order, Product, Coupon } = require('../models');
const settings = require('./settings.service');
const pricing = require('./pricing.service');
const razorpay = require('./razorpay.service');
const notify = require('./notification.service');
const { ApiError } = require('../utils/http');

async function generateOrderNo() {
  const d = new Date();
  const stamp = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  for (let i = 0; i < 8; i += 1) {
    const orderNo = `CK${stamp}${crypto.randomInt(1000, 9999)}`;
    // eslint-disable-next-line no-await-in-loop
    if (!(await Order.exists({ orderNo }))) return orderNo;
  }
  return `CK${stamp}${Date.now().toString().slice(-6)}`;
}

const pushHistory = (order, note, by = 'system') => order.statusHistory.push({ status: order.status, note, by });

/** Advance for a "pay part now" order: percent of the total, rounded to the rupee (at least Re 1). */
const advanceFor = (total, percent) => Math.min(total, Math.max(1, Math.round((total * percent) / 100)));

/** What the customer still owes on an order. */
const balanceDue = (order) => Math.max(0, order.charges.total - (order.payment.amountPaid || 0));

/** Amount the next online payment should collect: the advance first (partial plan), then the balance. */
function amountToCollect(order) {
  const { payment } = order;
  if (payment.plan === 'partial' && !(payment.amountPaid > 0)) return payment.advanceAmount;
  return balanceDue(order);
}

/** Reduce stock for product lines and raise low-stock alerts. Runs once per order. */
async function deductStock(order) {
  if (order.stockDeducted) return;
  const { lowStockThreshold } = await settings.get('order');
  for (const item of order.items.filter((i) => i.type === 'product')) {
    // eslint-disable-next-line no-await-in-loop
    const product = await Product.findOneAndUpdate(
      { _id: item.product, 'variants._id': item.variantId },
      { $inc: { 'variants.$.stock': -item.qty } },
      { returnDocument: 'after' }
    );
    const variant = product?.variants.id(item.variantId);
    if (variant && variant.stock < 0) {
      variant.stock = 0;
      // eslint-disable-next-line no-await-in-loop
      await product.save();
    }
    if (variant && variant.stock <= lowStockThreshold) {
      notify.emit('admin_low_stock', { product_name: product.name, variant: variant.label, stock: variant.stock, admin_link: `/admin/products/${product._id}/edit` });
    }
  }
  order.stockDeducted = true;
}

async function restoreStock(order) {
  if (!order.stockDeducted) return;
  for (const item of order.items.filter((i) => i.type === 'product')) {
    // eslint-disable-next-line no-await-in-loop
    await Product.updateOne({ _id: item.product, 'variants._id': item.variantId }, { $inc: { 'variants.$.stock': item.qty } });
  }
  order.stockDeducted = false;
}

/** The order is now real (COD placed, or online payment received): reserve stock and tell everyone. */
async function finalizePlacement(order) {
  order.status = 'placed';
  const note = order.payment.method === 'cod'
    ? 'Order placed (cash on delivery)'
    : order.payment.status === 'partially_paid'
      ? `Advance of Rs. ${order.payment.amountPaid} received. Balance Rs. ${balanceDue(order)} to be paid on ${order.fulfilment === 'pickup' ? 'pickup' : 'delivery'}.`
      : 'Payment received';
  pushHistory(order, note);
  await deductStock(order);
  if (order.couponCode) await Coupon.updateOne({ code: order.couponCode }, { $inc: { usedCount: 1 } });
  await order.save();
  notify.toCustomer('order_placed', order);
  notify.toAdmin(order.isUrgent ? 'admin_urgent_order' : 'admin_new_order', order, { priority: order.isUrgent ? 'high' : 'normal' });
}

/** Create an order from checkout input. Prices are always recalculated on the server. */
async function createOrder(input, user) {
  const q = await pricing.quote(input);
  if (q.issues.length) throw ApiError.badRequest(q.issues[0], q.issues);
  if (!input.termsAccepted) throw ApiError.badRequest('Please accept the terms to place your order');

  const pay = await settings.get('payment');
  const method = input.paymentMethod;
  if (method === 'cod') {
    if (!pay.codEnabled) throw ApiError.badRequest('Cash on delivery is not available');
    if (pay.codMaxAmount > 0 && q.charges.total > pay.codMaxAmount) throw ApiError.badRequest(`Cash on delivery is available up to Rs. ${pay.codMaxAmount} only`);
  } else if (!(pay.razorpayEnabled && pay.razorpayKeyId && pay.razorpayKeySecret)) {
    throw ApiError.badRequest('Online payment is not available right now');
  }

  const plan = method === 'razorpay' && input.paymentPlan === 'partial' ? 'partial' : 'full';
  if (plan === 'partial') {
    if (!pay.partialEnabled) throw ApiError.badRequest('Advance payment is not available right now. Please pay the full amount.');
    if (pay.partialMinOrder > 0 && q.charges.total < pay.partialMinOrder) throw ApiError.badRequest(`Advance payment is available on orders above Rs. ${pay.partialMinOrder}`);
  }
  const percent = Math.min(100, Math.max(1, Number(pay.partialPercent) || 20));

  const order = new Order({
    orderNo: await generateOrderNo(),
    accessToken: crypto.randomBytes(16).toString('hex'),
    user: user?._id,
    customer: input.customer,
    fulfilment: input.fulfilment,
    address: input.fulfilment === 'delivery' ? { ...input.address, pincode: input.pincode } : undefined,
    slot: q.slot,
    isUrgent: q.isUrgent,
    items: q.items,
    charges: q.charges,
    couponCode: q.couponCode,
    payment: {
      method,
      plan,
      status: 'pending',
      ...(plan === 'partial' ? { advancePercent: percent, advanceAmount: advanceFor(q.charges.total, percent) } : {}),
    },
    customerNote: input.customerNote,
    termsAccepted: true,
    status: q.needsApproval ? 'pending_approval' : method === 'cod' ? 'placed' : 'pending_payment',
  });

  if (q.needsApproval) {
    pushHistory(order, 'Custom cake sent for review');
    await order.save();
    notify.toCustomer('order_under_review', order);
    notify.toAdmin('admin_custom_cake', order, { priority: 'high' });
  } else if (method === 'cod') {
    await finalizePlacement(order);
  } else {
    pushHistory(order, plan === 'partial' ? `Waiting for advance payment of Rs. ${order.payment.advanceAmount}` : 'Waiting for online payment');
    await order.save();
  }
  return order;
}

const CLOSED = ['cancelled', 'rejected', 'delivered'];

/**
 * Start (or restart) an online payment: the full amount or the advance for an order waiting
 * for payment, or the remaining balance of an order whose advance is already paid.
 */
async function startPayment(order) {
  const { payment } = order;
  if (payment.status === 'paid') throw ApiError.badRequest('This order is already paid');
  const payingBalance = payment.status === 'partially_paid';
  if (payingBalance) {
    if (CLOSED.includes(order.status)) throw ApiError.badRequest('This order cannot be paid online now');
  } else {
    if (payment.method !== 'razorpay') throw ApiError.badRequest('This order is not an online payment order');
    if (order.status !== 'pending_payment') throw ApiError.badRequest('This order cannot be paid right now');
  }
  const amount = amountToCollect(order);
  if (amount <= 0) throw ApiError.badRequest('Nothing is due on this order');
  const rzp = await razorpay.createOrder(amount, order.orderNo);
  payment.razorpayOrderId = rzp.razorpayOrderId;
  payment.razorpayOrderAmount = amount;
  await order.save();
  return { ...rzp, purpose: payingBalance ? 'balance' : payment.plan === 'partial' ? 'advance' : 'full' };
}

/**
 * Record a successful online payment (full amount, advance or balance).
 * Safe to call twice for the same payment (browser callback + webhook).
 * @param {number} [amount] rupees received; defaults to what the current attempt asked for
 */
async function markPaid(order, razorpayPaymentId, amount) {
  const { payment } = order;
  if (payment.status === 'paid' || payment.transactions.some((t) => t.razorpayPaymentId === razorpayPaymentId)) return order;

  const received = Math.round(Number(amount) || payment.razorpayOrderAmount || balanceDue(order));
  payment.transactions.push({ razorpayOrderId: payment.razorpayOrderId, razorpayPaymentId, amount: received });
  payment.amountPaid = (payment.amountPaid || 0) + received;
  payment.razorpayPaymentId = razorpayPaymentId;
  const fullyPaid = balanceDue(order) <= 0;
  payment.status = fullyPaid ? 'paid' : 'partially_paid';
  if (fullyPaid) payment.paidAt = new Date();

  if (order.status === 'pending_payment') {
    await finalizePlacement(order);
  } else {
    if (payment.plan === 'partial' && fullyPaid) pushHistory(order, `Balance of Rs. ${received} paid online`);
    await order.save();
  }
  // {amount} in the "Payment received" message is what was just paid, not the order total.
  notify.toCustomer('payment_success', order, { amount: received });
  return order;
}

async function markPaymentFailed(order) {
  // A failed balance payment must not undo an advance that was already received.
  if (['paid', 'partially_paid'].includes(order.payment.status)) return;
  order.payment.status = 'failed';
  await order.save();
  notify.toCustomer('payment_failed', order);
  notify.toAdmin('admin_payment_failed', order);
}

/** Admin approves a custom cake, optionally adjusting the price (+/-). */
async function approveCustom(order, { adjustment = 0, note = '', by }) {
  if (order.status !== 'pending_approval') throw ApiError.badRequest('This order is not waiting for approval');
  const c = order.charges;
  c.adjustment = Math.round(Number(adjustment) || 0);
  c.total = Math.max(0, c.subtotal + c.delivery + c.slot + c.urgent - c.discount + c.tax + c.adjustment);
  if (order.payment.plan === 'partial') order.payment.advanceAmount = advanceFor(c.total, order.payment.advancePercent || 20);
  // The note is addressed to the customer, so it goes into the visible status history.
  pushHistory(order, `Design approved. ${note}`.trim(), by);

  if (order.payment.method === 'cod') {
    await finalizePlacement(order);
  } else {
    order.status = 'pending_payment';
    pushHistory(order, 'Waiting for payment', by);
    await order.save();
  }
  notify.toCustomer('custom_cake_approved', order, { note });
  return order;
}

// Which status may follow which - keeps the order flow sane in the admin panel.
const TRANSITIONS = {
  pending_approval: ['rejected', 'cancelled'],
  pending_payment: ['cancelled'],
  placed: ['confirmed', 'baking', 'cancelled'],
  confirmed: ['baking', 'ready', 'cancelled'],
  baking: ['ready', 'out_for_delivery', 'cancelled'],
  ready: ['out_for_delivery', 'delivered', 'cancelled'],
  out_for_delivery: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
  rejected: [],
};

async function updateStatus(order, status, { note = '', by = 'admin' } = {}) {
  if (!TRANSITIONS[order.status]?.includes(status)) {
    throw ApiError.badRequest(`Cannot change status from "${order.status}" to "${status}"`);
  }
  order.status = status;
  pushHistory(order, note, by);

  if (status === 'cancelled' || status === 'rejected') {
    await restoreStock(order);
    if (['paid', 'partially_paid'].includes(order.payment.status)) order.payment.status = 'refund_pending';
  }
  // Delivered / picked up = the cash (COD) or the remaining balance (advance orders) was collected.
  const collectsOnDelivery = (order.payment.method === 'cod' && order.payment.status === 'pending') || order.payment.status === 'partially_paid';
  if (status === 'delivered' && collectsOnDelivery) {
    order.payment.status = 'paid';
    order.payment.amountPaid = order.charges.total;
    order.payment.paidAt = new Date();
  }
  await order.save();
  notify.toCustomer(['cancelled', 'rejected'].includes(status) ? 'order_cancelled' : 'order_status', order, { note });
  return order;
}

/** Customer-initiated cancel, allowed only inside the configured window. */
async function cancelByCustomer(order) {
  const { cancelWindowHours } = await settings.get('order');
  const slotTime = new Date(`${order.slot.date}T${order.slot.start || '00:00'}:00`);
  const hoursAway = (slotTime - new Date()) / 36e5;
  const early = ['pending_approval', 'pending_payment'].includes(order.status);
  if (!early) {
    if (!['placed', 'confirmed'].includes(order.status)) throw ApiError.badRequest('This order can no longer be cancelled online. Please call the shop.');
    if (order.isUrgent) throw ApiError.badRequest('Urgent orders cannot be cancelled online. Please call the shop.');
    if (hoursAway < cancelWindowHours) throw ApiError.badRequest(`Orders can be cancelled only up to ${cancelWindowHours} hours before the slot.`);
  }
  return updateStatus(order, 'cancelled', { note: 'Cancelled by customer', by: 'customer' });
}

module.exports = { createOrder, startPayment, markPaid, markPaymentFailed, approveCustom, updateStatus, cancelByCustomer, balanceDue, amountToCollect, TRANSITIONS };
