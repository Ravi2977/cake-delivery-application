const crypto = require('crypto');
const { ApiError } = require('../utils/http');
const { STATUS_LABELS } = require('../services/notification.service');
const settings = require('../services/settings.service');

const wantsJson = (req) => req.xhr || (req.headers.accept || '').includes('application/json');

/** Every admin page needs a logged-in admin. */
function requireAdmin(req, res, next) {
  if (req.session.admin) return next();
  if (wantsJson(req)) return res.status(401).json({ success: false, message: 'Session expired. Please login again.' });
  if (req.method === 'GET') req.session.returnTo = req.originalUrl;
  res.redirect('/admin/login');
}

/** Restrict a route to certain roles (superadmin always passes). */
const requireRole = (...roles) => (req, _res, next) => {
  const { role } = req.session.admin;
  if (role === 'superadmin' || roles.includes(role)) return next();
  next(ApiError.forbidden('Your role does not have access to this section'));
};

/**
 * CSRF protection for the session-based admin panel: a per-session token that must
 * come back with every POST (hidden field `_csrf`, or `x-csrf-token` header for fetch/uploads).
 */
function csrf(req, res, next) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  res.locals.csrfToken = req.session.csrf;
  res.locals.csrfField = `<input type="hidden" name="_csrf" value="${req.session.csrf}">`;
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const sent = req.headers['x-csrf-token'] || req.body?._csrf;
  if (sent && sent === req.session.csrf) return next();
  next(ApiError.forbidden('Your session expired. Please refresh the page and try again.'));
}

const money = (n) => `Rs. ${Number(n || 0).toLocaleString('en-IN')}`;
const fmtDate = (d, withTime) => {
  if (!d) return '-';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return String(d);
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) });
};

/** Values every admin view can use. */
async function viewLocals(req, res, next) {
  const { general, theme, notification } = await settings.getAll();
  Object.assign(res.locals, {
    admin: req.session.admin || null,
    site: general,
    theme,
    soundEnabled: notification.soundEnabled,
    flash: { success: req.flash('success'), error: req.flash('error') },
    activeNav: '',
    currentPath: req.path,
    money,
    fmtDate,
    STATUS_LABELS,
    can: (...roles) => Boolean(req.session.admin) && (req.session.admin.role === 'superadmin' || roles.includes(req.session.admin.role)),
  });
  next();
}

module.exports = { requireAdmin, requireRole, csrf, viewLocals, money, fmtDate };
