const env = require('../config/env');
const { ApiError } = require('../utils/http');

const isApi = (req) => req.originalUrl.startsWith('/api/');
const wantsJson = (req) => isApi(req) || req.xhr || (req.headers.accept || '').includes('application/json');

function notFound(req, res, next) {
  if (isApi(req)) return next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
  if (req.originalUrl.startsWith('/admin')) return res.status(404).render('admin/error', { layout: false, title: 'Page not found', message: 'The page you are looking for does not exist.' });
  res.status(404).send('Not found');
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong';
  let details = err.details;

  if (err.name === 'ValidationError') {
    status = 400;
    details = Object.values(err.errors || {}).map((e) => ({ field: e.path, message: e.message }));
    message = details[0]?.message || 'Invalid data';
  } else if (err.name === 'CastError') {
    status = 404;
    message = 'Not found';
  } else if (err.code === 11000) {
    status = 409;
    message = `${Object.keys(err.keyValue || {})[0] || 'Value'} already exists`;
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    status = 400;
    message = 'File is too large (max 8 MB)';
  }

  if (status >= 500) {
    console.error(err);
    if (env.isProd) message = 'Something went wrong. Please try again.';
  }

  if (wantsJson(req)) return res.status(status).json({ success: false, message, ...(details ? { details } : {}) });

  // Admin panel: go back to the form with a flash message where possible.
  if (req.originalUrl.startsWith('/admin') && req.session && status < 500 && req.method !== 'GET') {
    req.flash('error', message);
    return res.redirect(req.get('referer') || '/admin');
  }
  res.status(status).render('admin/error', { layout: false, title: status === 404 ? 'Not found' : 'Something went wrong', message });
}

module.exports = { notFound, errorHandler };
