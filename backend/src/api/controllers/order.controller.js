const { Order } = require('../../models');
const pricing = require('../../services/pricing.service');
const orders = require('../../services/order.service');
const razorpay = require('../../services/razorpay.service');
const { STATUS_LABELS } = require('../../services/notification.service');
const { ApiError, ok, paginate, pageMeta } = require('../../utils/http');

const serialize = (order, { withToken = false } = {}) => {
  const o = order.toObject ? order.toObject() : order;
  // adminNote is for staff only and never leaves the admin panel.
  const { accessToken, __v, stockDeducted, adminNote, ...rest } = o;
  const balance = Math.max(0, (o.charges?.total || 0) - (o.payment?.amountPaid || 0));
  const payment = { ...rest.payment, balanceDue: o.payment?.status === 'paid' || o.payment?.status === 'refunded' ? 0 : balance };
  delete payment.transactions;
  return { ...rest, payment, statusLabel: STATUS_LABELS[o.status] || o.status, ...(withToken ? { accessToken } : {}) };
};

/** An order may be viewed by its owner (logged in) or by anyone holding its access token (guest checkout). */
async function loadOrder(req) {
  const order = await Order.findOne({ orderNo: req.params.orderNo }).select('+accessToken');
  if (!order) throw ApiError.notFound('Order not found');
  const token = req.headers['x-order-token'] || req.query.t;
  const isOwner = req.user && order.user && String(order.user) === String(req.user._id);
  if (!isOwner && token !== order.accessToken) throw ApiError.forbidden('You do not have access to this order');
  return order;
}

exports.quote = async (req, res) => ok(res, await pricing.quote(req.body));

exports.applyCoupon = async (req, res) => {
  const { coupon, discount } = await pricing.applyCoupon(req.body.code, Number(req.body.subtotal) || 0);
  ok(res, { code: coupon.code, description: coupon.description, discount });
};

exports.create = async (req, res) => {
  const order = await orders.createOrder(req.body, req.user);
  ok(res, serialize(order, { withToken: true }), undefined, 201);
};

exports.get = async (req, res) => ok(res, serialize(await loadOrder(req)));

exports.mine = async (req, res) => {
  const paging = paginate(req.query, 10);
  const filter = { user: req.user._id };
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit),
    Order.countDocuments(filter),
  ]);
  ok(res, items.map((o) => serialize(o)), pageMeta(total, paging));
};

/** Public tracking with order number + phone: returns status only, no personal details. */
exports.track = async (req, res) => {
  const phone = String(req.query.phone || '').replace(/\D/g, '').slice(-10);
  const order = await Order.findOne({ orderNo: String(req.query.orderNo || '').toUpperCase().trim() });
  if (!order || !phone || order.customer.phone.replace(/\D/g, '').slice(-10) !== phone) {
    throw ApiError.notFound('No order found with this order number and phone');
  }
  ok(res, {
    orderNo: order.orderNo,
    status: order.status,
    statusLabel: STATUS_LABELS[order.status],
    fulfilment: order.fulfilment,
    slot: order.slot,
    isUrgent: order.isUrgent,
    total: order.charges.total,
    paymentStatus: order.payment.status,
    amountPaid: order.payment.amountPaid || 0,
    items: order.items.map((i) => ({ name: i.name, variantLabel: i.variantLabel, qty: i.qty })),
    history: order.statusHistory.map((h) => ({ status: h.status, label: STATUS_LABELS[h.status], at: h.at })),
  });
};

exports.pay = async (req, res) => ok(res, await orders.startPayment(await loadOrder(req)));

exports.verify = async (req, res) => {
  const order = await loadOrder(req);
  const { razorpayOrderId, razorpayPaymentId, signature } = req.body;
  const valid = razorpayOrderId === order.payment.razorpayOrderId && (await razorpay.verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, signature }));
  if (!valid) {
    await orders.markPaymentFailed(order);
    throw ApiError.badRequest('Payment verification failed. If money was deducted it will be refunded automatically.');
  }
  ok(res, serialize(await orders.markPaid(order, razorpayPaymentId, order.payment.razorpayOrderAmount)));
};

exports.cancel = async (req, res) => ok(res, serialize(await orders.cancelByCustomer(await loadOrder(req))));

/** Razorpay webhook - a safety net when the customer closes the browser before verification. */
exports.webhook = async (req, res) => {
  const raw = req.body; // Buffer (express.raw)
  if (!(await razorpay.verifyWebhookSignature(raw, req.headers['x-razorpay-signature']))) {
    return res.status(400).json({ success: false, message: 'Invalid signature' });
  }
  const event = JSON.parse(raw.toString('utf8'));
  const payment = event.payload?.payment?.entity;
  if (payment?.order_id) {
    const order = await Order.findOne({ 'payment.razorpayOrderId': payment.order_id }).select('+accessToken');
    if (order) {
      if (event.event === 'payment.captured' || event.event === 'order.paid') await orders.markPaid(order, payment.id, payment.amount ? payment.amount / 100 : undefined);
      if (event.event === 'payment.failed') await orders.markPaymentFailed(order);
    }
  }
  res.json({ success: true });
};
