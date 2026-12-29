const env = require('../config/env');
const { Notification, NotificationTemplate, NotificationLog } = require('../models');
const settings = require('./settings.service');
const mail = require('./mail.service');
const realtime = require('./realtime.service');

const STATUS_LABELS = {
  pending_approval: 'Waiting for design approval',
  pending_payment: 'Waiting for payment',
  placed: 'Order placed',
  confirmed: 'Confirmed',
  baking: 'Being prepared',
  ready: 'Ready',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  rejected: 'Rejected',
};

/** Default templates - seeded once, then editable in Admin > Notifications > Templates. */
const ORDER_VARS = '{customer_name} {order_no} {amount} {paid_amount} {balance_amount} {status} {delivery_date} {slot} {fulfilment} {payment_method} {order_link} {note} {site_name}';
const DEFAULT_TEMPLATES = [
  { event: 'order_placed', name: 'Order confirmation', audience: 'customer', subject: 'Order {order_no} confirmed', body: 'Hi {customer_name},\n\nThank you for your order! We have received order {order_no} for Rs. {amount}.\n\n{fulfilment} on {delivery_date}, {slot}.\nPayment: {payment_method}\n\nTrack your order: {order_link}\n\n- {site_name}', variables: ORDER_VARS },
  { event: 'order_under_review', name: 'Custom cake received for review', audience: 'customer', subject: 'We are reviewing your custom cake ({order_no})', body: 'Hi {customer_name},\n\nWe have received your custom cake design (order {order_no}). Our baker will review it and confirm the final price shortly.\n\nView your order: {order_link}\n\n- {site_name}', variables: ORDER_VARS },
  { event: 'custom_cake_approved', name: 'Custom cake approved', audience: 'customer', subject: 'Your custom cake is approved ({order_no})', body: 'Hi {customer_name},\n\nGood news - your custom cake design is approved. Final amount: Rs. {amount}.\n{note}\n\nComplete your order here: {order_link}\n\n- {site_name}', variables: ORDER_VARS },
  { event: 'payment_success', name: 'Payment received', audience: 'customer', subject: 'Payment received for {order_no}', body: 'Hi {customer_name},\n\nWe have received your payment of Rs. {amount} for order {order_no}. We will start preparing it on time.\n\n{order_link}\n\n- {site_name}', variables: ORDER_VARS },
  { event: 'payment_failed', name: 'Payment failed', audience: 'customer', subject: 'Payment failed for {order_no}', body: 'Hi {customer_name},\n\nYour payment for order {order_no} did not go through. You can try again here:\n{order_link}\n\n- {site_name}', variables: ORDER_VARS },
  { event: 'order_status', name: 'Order status update', audience: 'customer', subject: 'Order {order_no}: {status}', body: 'Hi {customer_name},\n\nYour order {order_no} is now: {status}.\n{note}\n\nTrack it here: {order_link}\n\n- {site_name}', variables: ORDER_VARS },
  { event: 'order_cancelled', name: 'Order cancelled / rejected', audience: 'customer', subject: 'Order {order_no} {status}', body: 'Hi {customer_name},\n\nYour order {order_no} has been {status}.\n{note}\n\nIf you already paid, the refund will be processed as per our policy.\n\n- {site_name}', variables: ORDER_VARS },
  { event: 'admin_new_order', name: 'New order (admin)', audience: 'admin', subject: 'New order {order_no} - Rs. {amount}', body: 'New order {order_no} from {customer_name}.\nAmount: Rs. {amount} ({payment_method})\n{fulfilment} on {delivery_date}, {slot}\n\n{admin_link}', variables: `${ORDER_VARS} {admin_link}` },
  { event: 'admin_urgent_order', name: 'URGENT order (admin)', audience: 'admin', subject: 'URGENT order {order_no} - {slot}', body: 'URGENT order {order_no} from {customer_name}.\nAmount: Rs. {amount}\n{fulfilment} on {delivery_date}, {slot}\n\n{admin_link}', variables: `${ORDER_VARS} {admin_link}` },
  { event: 'admin_custom_cake', name: 'Custom cake needs review (admin)', audience: 'admin', subject: 'Custom cake to review - {order_no}', body: '{customer_name} designed a custom cake with a reference photo. Please review and confirm the price.\n\n{admin_link}', variables: `${ORDER_VARS} {admin_link}` },
  { event: 'admin_payment_failed', name: 'Payment failed (admin)', audience: 'admin', subject: 'Payment failed - {order_no}', body: 'Payment failed for order {order_no} ({customer_name}, Rs. {amount}).\n\n{admin_link}', variables: `${ORDER_VARS} {admin_link}` },
  { event: 'admin_low_stock', name: 'Low stock (admin)', audience: 'admin', subject: 'Low stock: {product_name}', body: '{product_name} ({variant}) has only {stock} left.\n\n{admin_link}', variables: '{product_name} {variant} {stock} {admin_link}' },
  { event: 'admin_contact_message', name: 'New contact message (admin)', audience: 'admin', subject: 'New message from {name}', body: '{name} ({phone} {email}) wrote:\n\n{message}\n\n{admin_link}', variables: '{name} {phone} {email} {message} {admin_link}' },
  { event: 'admin_new_review', name: 'New review to approve (admin)', audience: 'admin', subject: 'New review on {product_name}', body: '{name} rated {product_name} {rating}/5:\n\n{comment}\n\n{admin_link}', variables: '{name} {product_name} {rating} {comment} {admin_link}' },
];

const render = (text, vars) => String(text || '').replace(/\{(\w+)\}/g, (_m, key) => (vars[key] ?? ''));

const formatDate = (ymd) => {
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? ymd : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

/** Placeholder values for any order-related template. */
function orderVars(order, extra = {}) {
  const token = order.accessToken ? `?t=${order.accessToken}` : '';
  return {
    customer_name: order.customer.name,
    order_no: order.orderNo,
    amount: order.charges.total,
    status: STATUS_LABELS[order.status] || order.status,
    delivery_date: formatDate(order.slot.date),
    slot: order.slot.label || '',
    fulfilment: order.fulfilment === 'pickup' ? 'Pickup from shop' : 'Home delivery',
    payment_method: order.payment.method === 'cod' ? 'Cash on delivery' : order.payment.plan === 'partial' ? `Advance ${order.payment.advancePercent || ''}% online, rest on ${order.fulfilment === 'pickup' ? 'pickup' : 'delivery'}` : 'Online payment',
    paid_amount: order.payment.amountPaid || 0,
    balance_amount: Math.max(0, order.charges.total - (order.payment.amountPaid || 0)),
    order_link: `${env.clientUrl}/order/${order.orderNo}${token}`,
    admin_link: `${env.appUrl}/admin/orders/${order._id}`,
    note: '',
    ...extra,
  };
}

/**
 * Deliver one event through every enabled channel (in-app + email).
 * @param {string} event  template key
 * @param {object} vars   placeholder values
 * @param {object} target { userId, email, link, priority, orderNo }
 */
async function deliver(event, vars, target = {}) {
  const template = await NotificationTemplate.findOne({ event }).lean();
  if (!template) return;
  const { general, notification } = await settings.getAll();
  const data = { site_name: general.siteName, ...vars };
  const subject = render(template.subject, data);
  const body = render(template.body, data).replace(/\n{3,}/g, '\n\n');
  const isAdmin = template.audience === 'admin';

  if (template.inAppEnabled && (isAdmin || target.userId)) {
    const doc = await Notification.create({
      audience: isAdmin ? 'admin' : 'user',
      user: isAdmin ? undefined : target.userId,
      event,
      title: subject,
      message: body.split('\n').filter(Boolean)[0] || '',
      link: isAdmin ? (vars.admin_link || '').replace(env.appUrl, '') : target.link,
      priority: target.priority || 'normal',
    });
    if (isAdmin) realtime.publish('notification', { id: doc._id, title: doc.title, message: doc.message, link: doc.link, priority: doc.priority, createdAt: doc.createdAt });
  }

  if (template.emailEnabled) {
    const recipients = isAdmin
      ? String(notification.adminEmails || '').split(',').map((e) => e.trim()).filter(Boolean)
      : [target.email].filter(Boolean);
    for (const to of recipients) {
      // eslint-disable-next-line no-await-in-loop
      const result = await mail.send({ to, subject, text: body });
      // eslint-disable-next-line no-await-in-loop
      await NotificationLog.create({ channel: 'email', event, to, subject, body, status: result.status, error: result.error, orderNo: target.orderNo });
    }
  }
}

/**
 * Fire-and-forget: notifications run after the response is sent and can never
 * fail a request (checkout must not wait for an email server).
 */
function emit(event, vars, target) {
  setImmediate(() => deliver(event, vars, target).catch((err) => console.error(`[notify] ${event} failed:`, err.message)));
}

/** Convenience helpers for order events. */
const toCustomer = (event, order, extra) =>
  emit(event, orderVars(order, extra), { userId: order.user, email: order.customer.email, link: `/order/${order.orderNo}`, orderNo: order.orderNo });

const toAdmin = (event, order, { priority, ...extra } = {}) => emit(event, orderVars(order, extra), { priority, orderNo: order.orderNo });

async function seedTemplates() {
  for (const t of DEFAULT_TEMPLATES) {
    // eslint-disable-next-line no-await-in-loop
    await NotificationTemplate.updateOne({ event: t.event }, { $setOnInsert: t }, { upsert: true });
  }
}

module.exports = { emit, deliver, toCustomer, toAdmin, orderVars, seedTemplates, STATUS_LABELS, render };
