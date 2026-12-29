const { z } = require('zod');

const phone = z.string().trim().regex(/^[+\d][\d\s-]{8,15}$/, 'Enter a valid phone number');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

exports.register = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email(),
  phone: phone.optional().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters').max(72),
});

exports.login = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const address = z.object({
  label: z.string().max(30).optional(),
  name: z.string().max(60).optional(),
  phone: z.string().max(20).optional(),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().max(200).optional(),
  landmark: z.string().max(120).optional(),
  city: z.string().max(60).optional(),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6 digit pincode'),
});

exports.updateMe = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  phone: z.string().max(20).optional(),
  addresses: z.array(address).max(10).optional(),
  password: z.string().min(6).max(72).optional(),
  currentPassword: z.string().optional(),
});

const selections = z.object({
  shape: objectId,
  size: objectId,
  flavour: objectId,
  filling: objectId.optional().nullable(),
  frosting: objectId.optional().nullable(),
  colour: objectId.optional().nullable(),
  toppings: z.array(objectId).max(12).optional(),
});

exports.builderPrice = z.object({ selections, hasReference: z.boolean().optional() });

const cartItem = z.union([
  z.object({
    type: z.literal('custom'),
    selections,
    qty: z.coerce.number().int().min(1).max(20),
    cakeMessage: z.string().max(80).optional(),
    notes: z.string().max(500).optional(),
    // Only images uploaded through /cake-builder/reference-image are accepted.
    referenceImage: z.string().max(400).regex(/^(\/uploads\/|https:\/\/res\.cloudinary\.com\/)/, 'Invalid reference image').optional(),
  }),
  z.object({
    type: z.literal('product').optional(),
    productId: objectId,
    variantId: objectId,
    qty: z.coerce.number().int().min(1).max(50),
    cakeMessage: z.string().max(80).optional(),
  }),
]);

const cart = {
  items: z.array(cartItem).min(1, 'Your cart is empty').max(40),
  fulfilment: z.enum(['delivery', 'pickup']),
  pincode: z.string().trim().optional(),
  slot: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date'), label: z.string().min(1) }).optional(),
  isUrgent: z.boolean().optional(),
  couponCode: z.string().trim().max(30).optional(),
};

exports.quote = z.object(cart);

exports.createOrder = z
  .object({
    ...cart,
    customer: z.object({
      name: z.string().trim().min(2, 'Enter your name').max(60),
      phone,
      email: z.string().trim().toLowerCase().email().optional().or(z.literal('')),
    }),
    address: address.omit({ pincode: true, label: true, name: true, phone: true }).optional(),
    paymentMethod: z.enum(['razorpay', 'cod']),
    paymentPlan: z.enum(['full', 'partial']).optional(), // partial = advance online, rest on delivery
    customerNote: z.string().max(500).optional(),
    termsAccepted: z.literal(true, { message: 'Please accept the terms to place your order' }),
  })
  .refine((v) => v.fulfilment === 'pickup' || (v.address && /^\d{6}$/.test(v.pincode || '')), {
    message: 'Delivery address and pincode are required',
    path: ['address'],
  });

exports.verifyPayment = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  signature: z.string().min(1),
});

exports.coupon = z.object({ code: z.string().trim().min(1).max(30), subtotal: z.coerce.number().min(0) });

exports.review = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(600).optional(),
});

exports.contact = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(20).optional(),
  subject: z.string().trim().max(120).optional(),
  message: z.string().trim().min(5).max(2000),
});
