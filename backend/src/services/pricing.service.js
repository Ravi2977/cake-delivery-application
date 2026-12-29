const { Product, CakeOption, Pincode, Coupon, Order } = require('../models');
const settings = require('./settings.service');
const { ApiError } = require('../utils/http');

const round = (n) => Math.round(Number(n) || 0);
const SINGLE_TYPES = ['shape', 'size', 'flavour', 'filling', 'frosting', 'colour'];
const REQUIRED_TYPES = ['shape', 'size', 'flavour'];

/**
 * Price a "Build your own cake" design.
 *   each option = fixed price, or per-kg rate x chosen weight
 *   total       = sum(options) + design fee (+ reference image fee)
 * @param {object} selections { shape, size, flavour, filling?, frosting?, colour?, toppings?: [] } - CakeOption ids
 */
async function priceCustomCake(selections = {}, { hasReference = false } = {}) {
  const builder = await settings.get('builder');
  if (!builder.enabled) throw ApiError.badRequest('Custom cakes are not available right now');

  const ids = [...SINGLE_TYPES.map((t) => selections[t]), ...(selections.toppings || [])].filter(Boolean);
  const options = await CakeOption.find({ _id: { $in: ids }, isActive: true }).lean();
  const byId = new Map(options.map((o) => [String(o._id), o]));

  const chosen = [];
  for (const type of SINGLE_TYPES) {
    const option = byId.get(String(selections[type] || ''));
    if (option && option.type === type) chosen.push(option);
    else if (REQUIRED_TYPES.includes(type)) throw ApiError.badRequest(`Please choose a ${type} for your cake`);
  }
  for (const id of selections.toppings || []) {
    const option = byId.get(String(id));
    if (option && option.type === 'topping') chosen.push(option);
  }

  const weightKg = chosen.find((o) => o.type === 'size')?.weightKg || 1;
  const lines = chosen.map((o) => ({
    type: o.type,
    name: o.name,
    code: o.code,
    colorHex: o.colorHex,
    amount: round(o.priceType === 'perKg' ? o.price * weightKg : o.price),
  }));

  const designFee = round(builder.designFee);
  const referenceFee = hasReference ? round(builder.referenceImageFee) : 0;
  const total = lines.reduce((sum, l) => sum + l.amount, 0) + designFee + referenceFee;
  return { weightKg, lines, designFee, referenceFee, total };
}

/** Validate a coupon against a subtotal. Returns { coupon, discount } or throws. */
async function applyCoupon(code, subtotal) {
  const coupon = await Coupon.findOne({ code: String(code || '').toUpperCase().trim(), isActive: true });
  if (!coupon) throw ApiError.badRequest('This coupon code is not valid');
  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) throw ApiError.badRequest('This coupon is not active yet');
  if (coupon.expiresAt && coupon.expiresAt < now) throw ApiError.badRequest('This coupon has expired');
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) throw ApiError.badRequest('This coupon has reached its usage limit');
  if (subtotal < coupon.minOrder) throw ApiError.badRequest(`Add items worth Rs. ${coupon.minOrder - subtotal} more to use this coupon`);

  let discount = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  if (coupon.type === 'percent' && coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  return { coupon, discount: round(Math.min(discount, subtotal)) };
}

const toMinutes = (hhmm = '00:00') => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/**
 * Build a full price quote for a cart. Never throws for business-rule problems:
 * they are returned in `issues` so checkout can show them; the order service
 * refuses to create an order while any issue remains.
 */
async function quote(input) {
  const s = await settings.getAll();
  const issues = [];
  const items = [];
  let needsApproval = false;
  let hasCustom = false;
  let urgentBlockedBy = null;

  if (!s.order.shopOpen) issues.push(s.order.closedMessage);

  // ---- line items -------------------------------------------------------
  const productIds = (input.items || []).filter((i) => i.type !== 'custom').map((i) => i.productId);
  const products = await Product.find({ _id: { $in: productIds }, isActive: true }).lean();
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  for (const line of input.items || []) {
    const qty = Math.max(1, Math.min(50, parseInt(line.qty, 10) || 1));

    if (line.type === 'custom') {
      hasCustom = true;
      // eslint-disable-next-line no-await-in-loop
      const priced = await priceCustomCake(line.selections, { hasReference: Boolean(line.referenceImage) });
      if (line.referenceImage && s.builder.requireApprovalWithReference) needsApproval = true;
      if (!s.urgent.allowCustomCake) urgentBlockedBy = urgentBlockedBy || 'Custom cakes';
      items.push({
        type: 'custom',
        name: `Custom Cake (${priced.weightKg} kg)`,
        variantLabel: priced.lines.filter((l) => ['shape', 'flavour'].includes(l.type)).map((l) => l.name).join(', '),
        price: priced.total,
        qty,
        cakeMessage: String(line.cakeMessage || '').slice(0, s.builder.maxMessageLength || 40),
        custom: {
          weightKg: priced.weightKg,
          selections: priced.lines,
          designFee: priced.designFee + priced.referenceFee,
          referenceImage: line.referenceImage || undefined,
          notes: String(line.notes || '').slice(0, 500),
        },
      });
      continue;
    }

    const product = productMap.get(String(line.productId));
    const variant = product?.variants.find((v) => String(v._id) === String(line.variantId));
    if (!product || !variant) {
      issues.push('An item in your cart is no longer available. Please remove it and try again.');
      continue;
    }
    if (variant.stock < qty) issues.push(`${product.name} (${variant.label}) - only ${variant.stock} left in stock`);
    if (!product.allowUrgent) urgentBlockedBy = urgentBlockedBy || product.name;
    items.push({
      type: 'product',
      product: product._id,
      variantId: variant._id,
      name: product.name,
      variantLabel: variant.label,
      image: product.images?.[0],
      price: variant.price,
      qty,
      cakeMessage: product.allowCakeMessage ? String(line.cakeMessage || '').slice(0, 60) : undefined,
    });
  }

  if (!items.length && !issues.length) issues.push('Your cart is empty');
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);

  // ---- delivery / pickup ------------------------------------------------
  let delivery = 0;
  let pincodeInfo = null;
  if (input.fulfilment === 'pickup') {
    if (!s.order.pickupEnabled) issues.push('Pickup is not available right now');
  } else {
    pincodeInfo = input.pincode ? await Pincode.findOne({ pincode: String(input.pincode).trim(), isActive: true }).lean() : null;
    if (!input.pincode) {
      issues.push('Please enter your delivery pincode');
    } else if (!pincodeInfo) {
      issues.push(
        s.order.pickupEnabled
          ? 'We do not deliver to this pincode yet. You can choose "Pickup from shop" instead.'
          : 'We do not deliver to this pincode yet.'
      );
    } else {
      if (subtotal < pincodeInfo.minOrder) issues.push(`Minimum order for delivery to ${pincodeInfo.pincode} is Rs. ${pincodeInfo.minOrder}`);
      const free = pincodeInfo.freeDeliveryAbove > 0 && subtotal >= pincodeInfo.freeDeliveryAbove;
      delivery = free ? 0 : pincodeInfo.deliveryCharge;
    }
  }

  // ---- slot, lead time, urgent -----------------------------------------
  const isUrgent = Boolean(input.isUrgent);
  const slot = (s.order.slots || []).find((x) => x.isActive && x.label === input.slot?.label);
  let slotCharge = 0;
  let urgentCharge = 0;
  const leadHours = hasCustom ? Math.max(s.builder.leadTimeHours, s.order.leadTimeHours) : s.order.leadTimeHours;

  if (!input.slot?.date || !slot) {
    issues.push('Please choose a delivery date and time slot');
  } else {
    slotCharge = round(slot.extraCharge);
    const slotTime = new Date(`${input.slot.date}T${slot.start || '00:00'}:00`);
    const now = new Date();
    const hoursAway = (slotTime - now) / 36e5;

    if (Number.isNaN(slotTime.getTime())) {
      issues.push('Please choose a valid delivery date');
    } else if (isUrgent) {
      const nowMin = now.getHours() * 60 + now.getMinutes();
      if (!s.urgent.enabled) issues.push('Urgent orders are not available right now');
      else if (urgentBlockedBy) issues.push(`${urgentBlockedBy} cannot be ordered as urgent`);
      else if (pincodeInfo && !pincodeInfo.allowUrgent) issues.push('Urgent delivery is not available for this pincode');
      else if (nowMin < toMinutes(s.urgent.windowStart) || nowMin > toMinutes(s.urgent.windowEnd)) issues.push(`Urgent orders are accepted between ${s.urgent.windowStart} and ${s.urgent.windowEnd} only`);
      else if (hoursAway < s.urgent.minHours) issues.push(`Urgent orders need at least ${s.urgent.minHours} hours. Please pick a later slot.`);
      else if (s.urgent.dailyLimit > 0) {
        const count = await Order.countDocuments({ isUrgent: true, 'slot.date': input.slot.date, status: { $nin: ['cancelled', 'rejected', 'pending_payment'] } });
        if (count >= s.urgent.dailyLimit) issues.push('Urgent order slots are full for this date');
      }
      urgentCharge = round(s.urgent.chargeType === 'percent' ? (subtotal * s.urgent.chargeValue) / 100 : s.urgent.chargeValue);
    } else if (hoursAway < leadHours) {
      issues.push(
        `${hasCustom ? 'Custom cakes need' : 'We need'} at least ${leadHours} hours to prepare your order. Please choose a later slot${s.urgent.enabled && !urgentBlockedBy ? ' or select Urgent delivery' : ''}.`
      );
    }

    if (s.order.maxOrdersPerDay > 0) {
      const count = await Order.countDocuments({ 'slot.date': input.slot.date, status: { $nin: ['cancelled', 'rejected', 'pending_payment'] } });
      if (count >= s.order.maxOrdersPerDay) issues.push('We are fully booked for this date. Please choose another day.');
    }
  }

  // ---- coupon, tax, total ----------------------------------------------
  let discount = 0;
  let couponCode;
  let couponError;
  if (input.couponCode) {
    try {
      const applied = await applyCoupon(input.couponCode, subtotal);
      discount = applied.discount;
      couponCode = applied.coupon.code;
    } catch (err) {
      couponError = err.message; // an invalid coupon is reported but does not block the order
    }
  }

  const tax = round(((subtotal - discount) * (s.order.taxPercent || 0)) / 100);
  const total = Math.max(0, subtotal + delivery + slotCharge + urgentCharge - discount + tax);

  return {
    items,
    charges: { subtotal, delivery, slot: slotCharge, urgent: urgentCharge, discount, tax, adjustment: 0, total },
    slot: slot ? { date: input.slot.date, label: slot.label, start: slot.start } : null,
    isUrgent,
    couponCode,
    couponError,
    needsApproval,
    pincode: pincodeInfo ? { pincode: pincodeInfo.pincode, area: pincodeInfo.area } : null,
    issues: [...new Set(issues)],
  };
}

module.exports = { priceCustomCake, applyCoupon, quote };
