const { Setting } = require('../models');

/**
 * Site settings, stored one document per group and merged over these defaults.
 * Everything here is editable from Admin > Settings.
 */
const DEFAULTS = {
  general: {
    siteName: 'Sweet Crumbs Bakery',
    tagline: 'Handmade with love, baked fresh every day',
    logo: '',
    favicon: '',
    phone: '+91 98765 43210',
    whatsapp: '919876543210',
    email: 'hello@example.com',
    address: 'Main Market Road, Your City',
    openingHours: 'Mon - Sun: 9:00 AM - 10:00 PM',
    mapEmbedUrl: '',
    fssai: '',
    gstin: '',
    footerText: 'Cakes, cookies, namkeen and more - all handmade in small batches.',
    social: { instagram: '', facebook: '', youtube: '' },
  },
  theme: {
    primary: '#D6336C', // strawberry
    secondary: '#4A2C2A', // chocolate
    accent: '#E9A23B', // caramel
    background: '#FFF8F1', // cream
    surface: '#FFFFFF',
    announcement: 'Free delivery on orders above Rs. 799 | Freshly baked every morning',
    announcementEnabled: true,
  },
  seo: {
    metaTitle: 'Sweet Crumbs Bakery - Handmade Cakes, Cookies & Namkeen',
    metaDescription: 'Order handmade cakes, biscuits, mixtures and bakery treats online. Design your own custom cake.',
    ogImage: '',
    keywords: [],
    businessType: 'Bakery',
    priceRange: '',
    homeSchema: '',
    googleVerification: '',
    bingVerification: '',
  },
  storage: {
    driver: 'local', // local | cloudinary
    cloudinary: { cloudName: '', apiKey: '', apiSecret: '', folder: 'cakeshop' },
  },
  payment: {
    razorpayEnabled: false,
    razorpayKeyId: '',
    razorpayKeySecret: '',
    razorpayWebhookSecret: '',
    codEnabled: true,
    codMaxAmount: 0, // 0 = no limit
    partialEnabled: false, // let customers pay an advance online and the rest on delivery / pickup
    partialPercent: 20, // advance as % of the order total
    partialMinOrder: 0, // offer the advance option only from this order value (0 = every order)
  },
  order: {
    shopOpen: true,
    closedMessage: 'We are not taking orders right now. Please check back soon!',
    leadTimeHours: 4,
    maxOrdersPerDay: 0, // 0 = unlimited
    lowStockThreshold: 5,
    pickupEnabled: true,
    pickupAddress: 'Main Market Road, Your City',
    taxPercent: 0,
    cancelWindowHours: 12,
    cancellationPolicy: 'Orders can be cancelled up to 12 hours before the delivery slot. Custom and urgent orders cannot be cancelled once baking starts.',
    terms: 'Cakes are perishable - please consume within the mentioned shelf life. Slight variation in design and colour is natural for handmade products.',
    slots: [
      { label: 'Morning (9 AM - 12 PM)', start: '09:00', extraCharge: 0, isActive: true },
      { label: 'Afternoon (12 PM - 4 PM)', start: '12:00', extraCharge: 0, isActive: true },
      { label: 'Evening (4 PM - 8 PM)', start: '16:00', extraCharge: 0, isActive: true },
      { label: 'Midnight (11 PM - 12 AM)', start: '23:00', extraCharge: 150, isActive: true },
    ],
  },
  urgent: {
    enabled: true,
    chargeType: 'fixed', // fixed | percent
    chargeValue: 199,
    minHours: 2, // fastest possible delivery
    windowStart: '09:00', // urgent orders accepted between these times
    windowEnd: '19:00',
    allowCustomCake: false,
    dailyLimit: 0, // 0 = unlimited
    terms: 'Urgent orders are prepared on priority. Design options may be limited and urgent charges are non-refundable.',
  },
  builder: {
    enabled: true,
    designFee: 150,
    referenceImageFee: 100,
    leadTimeHours: 24,
    requireApprovalWithReference: true,
    maxMessageLength: 40,
    terms: 'Custom cakes are made to order. The final cake may differ slightly from the preview. If you upload a reference photo, we confirm the final price before you pay.',
  },
  notification: {
    adminEmails: '', // comma separated
    smtp: { host: '', port: 587, secure: false, user: '', pass: '', fromName: 'Sweet Crumbs Bakery', fromEmail: '' },
    soundEnabled: true,
  },
};

// Never sent to the public API and never echoed back into admin forms.
const SECRET_PATHS = ['storage.cloudinary.apiSecret', 'payment.razorpayKeySecret', 'payment.razorpayWebhookSecret', 'notification.smtp.pass'];

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

function deepMerge(base, override) {
  if (!isObject(base) || !isObject(override)) return override === undefined ? base : override;
  const out = { ...base };
  for (const key of Object.keys(override)) out[key] = deepMerge(base[key], override[key]);
  return out;
}

const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const setPath = (obj, path, value) => {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((o, k) => (o[k] = isObject(o[k]) ? o[k] : {}), obj);
  target[last] = value;
};

let cache = null;

async function getAll() {
  if (cache) return cache;
  const docs = await Setting.find().lean();
  const stored = Object.fromEntries(docs.map((d) => [d.key, d.value]));
  cache = deepMerge(DEFAULTS, stored);
  return cache;
}

async function get(group) {
  return (await getAll())[group];
}

/** Save one group. Blank secret fields keep their existing value. */
async function update(group, value) {
  if (!DEFAULTS[group]) throw new Error(`Unknown settings group: ${group}`);
  const current = await get(group);
  const next = deepMerge(current, value);
  for (const path of SECRET_PATHS.filter((p) => p.startsWith(`${group}.`))) {
    const sub = path.slice(group.length + 1);
    if (!getPath(value, sub)) setPath(next, sub, getPath(current, sub) || '');
  }
  await Setting.findOneAndUpdate({ key: group }, { value: next }, { upsert: true });
  cache = null;
  return next;
}

/** Copy of all settings with secrets blanked - safe to render in admin forms. */
async function getForAdmin() {
  const all = JSON.parse(JSON.stringify(await getAll()));
  const secretsSet = {};
  for (const path of SECRET_PATHS) {
    secretsSet[path] = Boolean(getPath(all, path));
    setPath(all, path, '');
  }
  return { settings: all, secretsSet };
}

/** Subset that the customer website is allowed to see. */
async function getPublic() {
  const s = await getAll();
  return {
    general: s.general,
    theme: s.theme,
    seo: s.seo,
    order: {
      shopOpen: s.order.shopOpen,
      closedMessage: s.order.closedMessage,
      leadTimeHours: s.order.leadTimeHours,
      pickupEnabled: s.order.pickupEnabled,
      pickupAddress: s.order.pickupAddress,
      taxPercent: s.order.taxPercent,
      cancellationPolicy: s.order.cancellationPolicy,
      terms: s.order.terms,
      slots: (s.order.slots || []).filter((slot) => slot.isActive),
    },
    urgent: s.urgent,
    builder: s.builder,
    payment: {
      razorpayEnabled: Boolean(s.payment.razorpayEnabled && s.payment.razorpayKeyId && s.payment.razorpayKeySecret),
      codEnabled: s.payment.codEnabled,
      codMaxAmount: s.payment.codMaxAmount,
      partialEnabled: Boolean(s.payment.partialEnabled && s.payment.razorpayEnabled && s.payment.razorpayKeyId && s.payment.razorpayKeySecret),
      partialPercent: s.payment.partialPercent,
      partialMinOrder: s.payment.partialMinOrder,
    },
  };
}

module.exports = { DEFAULTS, getAll, get, update, getForAdmin, getPublic };
