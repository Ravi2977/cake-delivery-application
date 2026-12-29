const { resources, applySlug } = require('../resources');
const { renderFields, coerce } = require('../form');
const { ApiError, escapeRegex } = require('../../utils/http');
const { cleanSeo } = require('../../utils/seo');

const PER_PAGE = 20;

/** Resolve :resource and check the admin's role. */
function loadResource(req, res, next) {
  const resource = resources[req.params.resource];
  if (!resource) return next(ApiError.notFound('Page not found'));
  const { role } = req.session.admin;
  if (role !== 'superadmin' && !resource.roles.includes(role)) return next(ApiError.forbidden('Your role does not have access to this section'));
  req.resource = resource;
  res.locals.resource = resource;
  res.locals.activeNav = resource.key;
  next();
}

const fieldsFor = async (resource, doc, req) => (typeof resource.fields === 'function' ? resource.fields(doc, req) : resource.fields);

async function list(req, res) {
  const { resource } = req;
  const filter = {};
  const q = String(req.query.q || '').trim();
  if (q && resource.searchFields?.length) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = resource.searchFields.map((f) => ({ [f]: rx }));
  }
  const filters = resource.filters ? await resource.filters() : [];
  for (const f of filters) if (req.query[f.name]) filter[f.name] = req.query[f.name];

  const perPage = resource.perPage || PER_PAGE;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  let query = resource.model.find(filter).sort(resource.sort || { createdAt: -1 }).skip((page - 1) * perPage).limit(perPage);
  if (resource.populate) query = query.populate(resource.populate);
  const [docs, total] = await Promise.all([query, resource.model.countDocuments(filter)]);

  res.render(resource.listView || 'admin/resource/list', {
    title: resource.title,
    docs,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / perPage)),
    q,
    filters,
    query: req.query,
  });
}

async function renderForm(req, res, doc, values) {
  const { resource } = req;
  const fields = await fieldsFor(resource, doc, req);
  res.render('admin/resource/form', {
    title: `${doc ? 'Edit' : 'New'} ${resource.singular}`,
    doc,
    formHtml: renderFields(fields, values || doc?.toObject({ virtuals: false }) || {}),
    formAction: `/admin/${resource.key}${doc ? `/${doc._id}` : ''}${req.query.type ? `?type=${encodeURIComponent(req.query.type)}` : ''}`,
    needsRichText: fields.some((f) => f.type === 'richtext'),
  });
}

async function newForm(req, res) {
  if (req.resource.canCreate === false) throw ApiError.forbidden('Items cannot be added here');
  await renderForm(req, res, null);
}

async function editForm(req, res) {
  if (req.resource.canEdit === false) throw ApiError.forbidden('Items cannot be edited here');
  const doc = await req.resource.model.findById(req.params.id);
  if (!doc) throw ApiError.notFound(`${req.resource.singular} not found`);
  await renderForm(req, res, doc);
}

async function save(req, res) {
  const { resource } = req;
  const isNew = !req.params.id;
  if (isNew && resource.canCreate === false) throw ApiError.forbidden('Items cannot be added here');
  if (!isNew && resource.canEdit === false) throw ApiError.forbidden('Items cannot be edited here');

  const doc = isNew ? null : await resource.model.findById(req.params.id);
  if (!isNew && !doc) throw ApiError.notFound(`${resource.singular} not found`);

  const fields = await fieldsFor(resource, doc, req);
  const data = coerce(fields, req.body);

  try {
    cleanSeo(data.seo);
    if (resource.beforeSave) await resource.beforeSave(data, doc, req);
    await applySlug(resource, data, doc);
    const target = doc || new resource.model();
    target.set(data);
    await target.save();
    if (resource.afterSave) await resource.afterSave(target, req);
    req.flash('success', `${resource.singular} saved`);
    res.redirect(`/admin/${resource.key}`);
  } catch (err) {
    // Show the form again with what the admin typed instead of losing their work.
    const message = err.code === 11000 ? `${Object.keys(err.keyValue || {})[0] || 'Value'} already exists` : err.name === 'ValidationError' ? Object.values(err.errors)[0].message : err.status ? err.message : null;
    if (!message) throw err;
    res.locals.flash = { error: [message] };
    res.status(400);
    await renderForm(req, res, doc, { ...(doc ? doc.toObject() : {}), ...data });
  }
}

async function remove(req, res) {
  const { resource } = req;
  if (resource.canDelete === false) throw ApiError.forbidden('Items cannot be deleted here');
  const doc = await resource.model.findById(req.params.id);
  if (!doc) throw ApiError.notFound(`${resource.singular} not found`);
  if (resource.beforeDelete) await resource.beforeDelete(doc, req);
  await doc.deleteOne();
  if (resource.afterDelete) await resource.afterDelete(doc, req);
  req.flash('success', `${resource.singular} deleted`);
  res.redirect(req.get('referer') || `/admin/${resource.key}`);
}

/** Flip a boolean column straight from the list (Active, Approved ...). */
async function toggle(req, res) {
  const { resource } = req;
  const field = req.params.field;
  const allowed = ['isActive', 'isApproved', 'isPublished', 'isRead', 'isBestseller', 'isFeatured', 'showOnHome'];
  if (!allowed.includes(field) || !resource.model.schema.path(field)) throw ApiError.badRequest('This field cannot be toggled');
  const doc = await resource.model.findById(req.params.id);
  if (!doc) throw ApiError.notFound();
  doc[field] = !doc[field];
  await doc.save();
  if (resource.afterSave) await resource.afterSave(doc, req);
  res.json({ success: true, value: doc[field] });
}

/** Save drag-and-drop order (landing page sections). */
async function reorder(req, res) {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  await Promise.all(ids.map((id, index) => req.resource.model.updateOne({ _id: id }, { sortOrder: index + 1 })));
  res.json({ success: true });
}

async function rowAction(req, res) {
  const action = (req.resource.rowActions || []).find((a) => a.key === req.params.action);
  if (!action) throw ApiError.notFound();
  const doc = await req.resource.model.findById(req.params.id);
  if (!doc) throw ApiError.notFound();
  req.flash('success', await action.run(doc, req));
  res.redirect(req.get('referer') || `/admin/${req.resource.key}`);
}

module.exports = { loadResource, list, newForm, editForm, save, remove, toggle, reorder, rowAction };
