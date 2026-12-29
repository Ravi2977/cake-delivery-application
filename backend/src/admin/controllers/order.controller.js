const { Order } = require('../../models');
const orders = require('../../services/order.service');
const { ApiError, escapeRegex } = require('../../utils/http');

const PER_PAGE = 20;
const TABS = {
  all: {},
  new: { status: 'placed' },
  approval: { status: 'pending_approval' },
  kitchen: { status: { $in: ['confirmed', 'baking'] } },
  dispatch: { status: { $in: ['ready', 'out_for_delivery'] } },
  done: { status: 'delivered' },
  cancelled: { status: { $in: ['cancelled', 'rejected'] } },
  unpaid: { status: 'pending_payment' },
  balance: { 'payment.status': 'partially_paid', status: { $nin: ['cancelled', 'rejected'] } },
};

const find = async (id) => {
  const order = await Order.findById(id).select('+accessToken').populate('user', 'name email');
  if (!order) throw ApiError.notFound('Order not found');
  return order;
};

exports.list = async (req, res) => {
  const tab = TABS[req.query.tab] ? req.query.tab : 'all';
  const filter = { ...TABS[tab] };
  const q = String(req.query.q || '').trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ orderNo: rx }, { 'customer.name': rx }, { 'customer.phone': rx }];
  }
  if (req.query.date) filter['slot.date'] = req.query.date;
  if (req.query.urgent === '1') filter.isUrgent = true;

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const [docs, total, counts] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PER_PAGE).limit(PER_PAGE).lean(),
    Order.countDocuments(filter),
    Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  const tabCounts = { new: byStatus.placed || 0, approval: byStatus.pending_approval || 0, kitchen: (byStatus.confirmed || 0) + (byStatus.baking || 0), dispatch: (byStatus.ready || 0) + (byStatus.out_for_delivery || 0) };

  res.render('admin/orders/list', { title: 'Orders', activeNav: 'orders', docs, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)), tab, q, query: req.query, tabCounts });
};

exports.detail = async (req, res) => {
  const order = await find(req.params.id);
  res.render('admin/orders/detail', { title: `Order ${order.orderNo}`, activeNav: 'orders', order, nextStatuses: orders.TRANSITIONS[order.status] || [] });
};

/** Printable slip for the kitchen: what to bake, the message on the cake and when it is due. */
exports.slip = async (req, res) => {
  const order = await find(req.params.id);
  res.render('admin/orders/slip', { layout: false, order });
};

exports.updateStatus = async (req, res) => {
  const order = await find(req.params.id);
  await orders.updateStatus(order, req.body.status, { note: String(req.body.note || '').trim(), by: req.session.admin.name });
  req.flash('success', 'Order status updated and customer notified');
  res.redirect(`/admin/orders/${order._id}`);
};

exports.approve = async (req, res) => {
  const order = await find(req.params.id);
  await orders.approveCustom(order, { adjustment: req.body.adjustment, note: String(req.body.note || '').trim(), by: req.session.admin.name });
  req.flash('success', 'Custom cake approved. The customer has been notified.');
  res.redirect(`/admin/orders/${order._id}`);
};

exports.saveNote = async (req, res) => {
  const order = await find(req.params.id);
  order.adminNote = String(req.body.adminNote || '').slice(0, 1000);
  await order.save();
  req.flash('success', 'Note saved');
  res.redirect(`/admin/orders/${order._id}`);
};

/** Manual payment bookkeeping: COD collected, or refund completed. */
exports.updatePayment = async (req, res) => {
  const order = await find(req.params.id);
  const { action } = req.body;
  if (action === 'mark_paid' && ['pending', 'partially_paid', 'failed'].includes(order.payment.status)) {
    order.payment.status = 'paid';
    order.payment.amountPaid = order.charges.total;
    order.payment.paidAt = new Date();
  } else if (action === 'mark_refunded' && order.payment.status === 'refund_pending') {
    order.payment.status = 'refunded';
  } else {
    throw ApiError.badRequest('This payment action is not available for the order');
  }
  order.statusHistory.push({ status: order.status, note: action === 'mark_paid' ? 'Payment marked as received (full amount)' : 'Refund marked as completed', by: req.session.admin.name });
  await order.save();
  req.flash('success', 'Payment updated');
  res.redirect(`/admin/orders/${order._id}`);
};
