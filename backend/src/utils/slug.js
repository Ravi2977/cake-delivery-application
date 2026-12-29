const slugify = require('slugify');

const toSlug = (text) => slugify(String(text || ''), { lower: true, strict: true, trim: true });

/** Returns a slug that is unique for the given model (appends -2, -3 ... when needed). */
async function uniqueSlug(Model, text, excludeId) {
  const base = toSlug(text) || 'item';
  let slug = base;
  let n = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await Model.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    n += 1;
    slug = `${base}-${n}`;
  }
  return slug;
}

module.exports = { toSlug, uniqueSlug };
