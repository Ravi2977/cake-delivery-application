const settings = require('../../services/settings.service');
const mail = require('../../services/mail.service');
const groups = require('../settings.fields');
const { renderFields, coerce } = require('../form');
const { ApiError } = require('../../utils/http');
const { cleanSchemaJson } = require('../../utils/seo');

/** Groups without `roles` are open to managers too; `roles: []` means owner only. */
const canOpen = (group, role) => role === 'superadmin' || (!group.roles && role === 'manager');

exports.index = async (req, res) => {
  const { role } = req.session.admin;
  const allowed = Object.entries(groups).filter(([, g]) => canOpen(g, role));
  const active = allowed.find(([key]) => key === req.params.group) || allowed[0];
  if (!active) throw ApiError.forbidden('Your role does not have access to settings');
  const [key, group] = active;

  const { settings: values, secretsSet } = await settings.getForAdmin();
  // Tell the admin when a secret is already saved without ever sending it to the browser.
  const fields = group.fields.map((f) => (f.secret ? { ...f, placeholder: secretsSet[f.secret] ? 'Saved - leave blank to keep' : 'Not set' } : f));

  res.render('admin/settings/index', {
    title: 'Settings',
    activeNav: 'settings',
    tabs: allowed.map(([k, g]) => ({ key: k, title: g.title, icon: g.icon })),
    activeKey: key,
    group,
    formHtml: renderFields(fields, values[key]),
  });
};

exports.save = async (req, res) => {
  const group = groups[req.params.group];
  if (!group || !canOpen(group, req.session.admin.role)) throw ApiError.forbidden('Your role does not have access to this setting');
  const value = coerce(group.fields, req.body);
  if (req.params.group === 'seo') value.homeSchema = cleanSchemaJson(value.homeSchema, 'Extra home page schema');
  await settings.update(req.params.group, value);
  req.flash('success', `${group.title} saved`);
  res.redirect(`/admin/settings/${req.params.group}`);
};

/** Send a test email so the admin can confirm SMTP works. */
exports.testEmail = async (req, res) => {
  const result = await mail.send({ to: req.session.admin.email, subject: 'Test email from your bakery admin', text: 'If you can read this, email notifications are working.' });
  if (result.status === 'sent') req.flash('success', `Test email sent to ${req.session.admin.email}`);
  else req.flash('error', `Could not send test email: ${result.error}`);
  res.redirect('/admin/settings/notification');
};
