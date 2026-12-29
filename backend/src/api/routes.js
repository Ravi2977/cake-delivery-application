const express = require('express');
const rateLimit = require('express-rate-limit');
const { validate } = require('../utils/http');
const { optionalUser, requireUser } = require('../middlewares/auth');
const upload = require('../middlewares/upload');
const v = require('./validators');

const catalog = require('./controllers/catalog.controller');
const content = require('./controllers/content.controller');
const auth = require('./controllers/auth.controller');
const builder = require('./controllers/builder.controller');
const order = require('./controllers/order.controller');

/**
 * Public REST API (v1), mounted at /api/v1.
 * Full reference with request/response schemas: /api/docs (Swagger UI).
 */
const router = express.Router();

const limiter = (max, minutes = 15) => rateLimit({ windowMs: minutes * 60 * 1000, limit: max, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many requests. Please try again in a few minutes.' } });
const authLimiter = limiter(20);
const writeLimiter = limiter(30);

// ---- Site content ----------------------------------------------------------
router.get('/settings', content.publicSettings);
router.get('/home', content.home);
router.get('/sitemap', content.sitemap);
router.get('/blogs', content.listBlogs);
router.get('/blogs/:slug', content.getBlog);
router.get('/pages/:slug', content.getPage);
router.get('/testimonials', content.listTestimonials);
router.post('/contact', writeLimiter, validate(v.contact), content.contact);

// ---- Catalogue -------------------------------------------------------------
router.get('/categories', catalog.listCategories);
router.get('/categories/:slug', catalog.getCategory);
router.get('/products', catalog.listProducts);
router.get('/products/:slug', catalog.getProduct);
router.post('/products/:slug/reviews', writeLimiter, optionalUser, validate(v.review), catalog.createReview);
router.get('/delivery/check/:pincode', catalog.checkPincode);

// ---- Customer account ------------------------------------------------------
router.post('/auth/register', authLimiter, validate(v.register), auth.register);
router.post('/auth/login', authLimiter, validate(v.login), auth.login);
router.get('/auth/me', requireUser, auth.me);
router.put('/auth/me', requireUser, validate(v.updateMe), auth.updateMe);
router.get('/notifications', requireUser, auth.myNotifications);
router.post('/notifications/read', requireUser, auth.readNotifications);

// ---- Build your own cake ---------------------------------------------------
router.get('/cake-builder/options', builder.options);
router.post('/cake-builder/price', validate(v.builderPrice), builder.price);
router.post('/cake-builder/reference-image', limiter(15, 60), upload.single('image'), builder.uploadReference);

// ---- Cart, checkout, orders ------------------------------------------------
router.post('/orders/quote', validate(v.quote), order.quote);
router.post('/coupons/apply', writeLimiter, validate(v.coupon), order.applyCoupon);
router.post('/orders', writeLimiter, optionalUser, validate(v.createOrder), order.create);
router.get('/orders/my', requireUser, order.mine);
router.get('/orders/track', limiter(40), order.track);
router.get('/orders/:orderNo', optionalUser, order.get);
router.post('/orders/:orderNo/pay', optionalUser, order.pay);
router.post('/orders/:orderNo/verify', optionalUser, validate(v.verifyPayment), order.verify);
router.post('/orders/:orderNo/cancel', optionalUser, order.cancel);

module.exports = router;
