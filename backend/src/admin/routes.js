const express = require('express');
const rateLimit = require('express-rate-limit');
const upload = require('../middlewares/upload');
const { requireAdmin, requireRole, csrf, viewLocals } = require('./middleware');

const auth = require('./controllers/auth.controller');
const dashboard = require('./controllers/dashboard.controller');
const order = require('./controllers/order.controller');
const media = require('./controllers/media.controller');
const settings = require('./controllers/settings.controller');
const notification = require('./controllers/notification.controller');
const resource = require('./controllers/resource.controller');

/** Admin panel (server-rendered EJS), mounted at /admin. */
const router = express.Router();

router.use(viewLocals);
router.use(csrf);

// ---- Login ------------------------------------------------------------------
router.get('/login', auth.loginForm);
router.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false, message: 'Too many login attempts. Please try again in 15 minutes.' }), auth.login);
router.post('/logout', auth.logout);

router.use(requireAdmin);

router.get('/', dashboard.index);
router.get('/profile', auth.profileForm);
router.post('/profile', auth.updateProfile);

// ---- Orders -----------------------------------------------------------------
const orderRole = requireRole('manager');
router.get('/orders', orderRole, order.list);
router.get('/orders/:id', orderRole, order.detail);
router.get('/orders/:id/slip', orderRole, order.slip);
router.post('/orders/:id/status', orderRole, order.updateStatus);
router.post('/orders/:id/approve', orderRole, order.approve);
router.post('/orders/:id/note', orderRole, order.saveNote);
router.post('/orders/:id/payment', orderRole, order.updatePayment);

// ---- Media library ----------------------------------------------------------
router.get('/media', media.index);
router.get('/media/json', media.json);
router.post('/media/upload', upload.array('files', 12), media.upload);
router.post('/media/:id/alt', media.updateAlt);
router.post('/media/:id/delete', media.remove);

// ---- Notifications ----------------------------------------------------------
router.get('/notifications', notification.index);
router.get('/notifications/json', notification.json);
router.get('/notifications/stream', notification.stream);
router.post('/notifications/read-all', notification.readAll);
router.get('/notifications/:id/open', notification.open);

// ---- Settings ---------------------------------------------------------------
router.get('/settings', settings.index);
router.post('/settings/notification/test-email', requireRole(), settings.testEmail);
router.get('/settings/:group', settings.index);
router.post('/settings/:group', settings.save);

// ---- Generic CRUD screens (see admin/resources.js) --------------------------
router.get('/:resource', resource.loadResource, resource.list);
router.get('/:resource/new', resource.loadResource, resource.newForm);
router.post('/:resource', resource.loadResource, resource.save);
router.post('/:resource/reorder', resource.loadResource, resource.reorder);
router.get('/:resource/:id/edit', resource.loadResource, resource.editForm);
router.post('/:resource/:id', resource.loadResource, resource.save);
router.post('/:resource/:id/delete', resource.loadResource, resource.remove);
router.post('/:resource/:id/toggle/:field', resource.loadResource, resource.toggle);
router.post('/:resource/:id/action/:action', resource.loadResource, resource.rowAction);

module.exports = router;
