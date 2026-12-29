/** Operational error with an HTTP status; anything else is treated as a 500. */
class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
  static badRequest(msg, details) { return new ApiError(400, msg, details); }
  static unauthorized(msg = 'Please login to continue') { return new ApiError(401, msg); }
  static forbidden(msg = 'You are not allowed to do this') { return new ApiError(403, msg); }
  static notFound(msg = 'Not found') { return new ApiError(404, msg); }
}

/** Uniform success envelope used by every API endpoint. */
const ok = (res, data = null, meta, status = 200) =>
  res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });

/** Validate req[source] with a zod schema and replace it with the parsed value. */
const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(ApiError.badRequest(details[0] ? `${details[0].field}: ${details[0].message}` : 'Invalid input', details));
  }
  if (source === 'body') req.body = result.data;
  else req.validated = result.data;
  next();
};

const paginate = (query, defaultLimit = 12, maxLimit = 60) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

const pageMeta = (total, { page, limit }) => ({ total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });

const escapeRegex = (s = '') => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { ApiError, ok, validate, paginate, pageMeta, escapeRegex };
