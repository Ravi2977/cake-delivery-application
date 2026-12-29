const { ApiError } = require('./http');

/**
 * Check and tidy the JSON-LD an admin pasted. Accepts a JSON object or array, with or without
 * a surrounding <script> tag. Returns pretty-printed JSON ('' when blank); throws a 400 when invalid.
 */
function cleanSchemaJson(raw, label = 'Extra schema (JSON-LD)') {
  let text = String(raw || '').trim();
  if (!text) return '';
  text = text.replace(/^<script[^>]*>/i, '').replace(/<\/script>\s*$/i, '').trim();
  let value;
  try {
    value = JSON.parse(text);
  } catch (err) {
    throw ApiError.badRequest(`${label} is not valid JSON: ${err.message}`);
  }
  if (!value || typeof value !== 'object') throw ApiError.badRequest(`${label} must be a JSON object { ... } or a list [ ... ]`);
  return JSON.stringify(value, null, 2);
}

/** Canonical link must be a full http(s) URL or a site path starting with "/". */
function cleanCanonical(raw) {
  const url = String(raw || '').trim();
  if (!url) return '';
  if (url.startsWith('/') || /^https?:\/\/[^\s]+$/i.test(url)) return url;
  throw ApiError.badRequest('Canonical URL must start with https:// or /');
}

/** Validate the `seo` part of a posted admin form in place. */
function cleanSeo(seo) {
  if (!seo) return;
  if ('schema' in seo) seo.schema = cleanSchemaJson(seo.schema);
  if ('canonical' in seo) seo.canonical = cleanCanonical(seo.canonical);
}

module.exports = { cleanSchemaJson, cleanCanonical, cleanSeo };
