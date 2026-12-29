const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const { ApiError } = require('../utils/http');

const signToken = (user) => jwt.sign({ sub: String(user._id) }, env.jwtSecret, { expiresIn: env.jwtExpires });

async function resolveUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  let payload;
  try {
    payload = jwt.verify(header.slice(7), env.jwtSecret);
  } catch {
    return null; // invalid or expired token
  }
  // A database error is a 500, not "logged out", so the storefront keeps the login.
  const user = await User.findById(payload.sub);
  return user && user.isActive ? user : null;
}

/** Attaches req.user when a valid token is sent; guests pass through. */
async function optionalUser(req, _res, next) {
  req.user = await resolveUser(req);
  next();
}

/** Rejects the request unless a valid customer token is sent. */
async function requireUser(req, _res, next) {
  req.user = await resolveUser(req);
  if (!req.user) return next(ApiError.unauthorized());
  next();
}

module.exports = { signToken, optionalUser, requireUser };
