const crypto = require('crypto');
const { Admin } = require('../../models');
const { ApiError } = require('../../utils/http');

exports.loginForm = (req, res) => {
  if (req.session.admin) return res.redirect('/admin');
  res.render('admin/login', { layout: false, title: 'Admin Login' });
};

exports.login = async (req, res, next) => {
  const email = String(req.body.email || '').toLowerCase().trim();
  const admin = await Admin.findOne({ email }).select('+password');
  if (!admin || !admin.isActive || !(await admin.checkPassword(String(req.body.password || '')))) {
    req.flash('error', 'Incorrect email or password');
    return res.redirect('/admin/login');
  }
  admin.lastLoginAt = new Date();
  await admin.save();

  // New session id on login prevents session fixation.
  const flashNext = req.session.returnTo;
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.admin = { id: String(admin._id), name: admin.name, email: admin.email, role: admin.role };
    req.session.csrf = crypto.randomBytes(24).toString('hex');
    res.redirect(flashNext && flashNext.startsWith('/admin') ? flashNext : '/admin');
  });
};

exports.logout = (req, res) => {
  req.session.destroy(() => res.redirect('/admin/login'));
};

exports.profileForm = (_req, res) => res.render('admin/profile', { title: 'My Profile', activeNav: 'profile' });

exports.updateProfile = async (req, res) => {
  const admin = await Admin.findById(req.session.admin.id).select('+password');
  if (!admin) throw ApiError.unauthorized();
  const name = String(req.body.name || '').trim();
  if (name) admin.name = name;
  if (req.body.password) {
    if (!(await admin.checkPassword(String(req.body.currentPassword || '')))) throw ApiError.badRequest('Current password is incorrect');
    if (String(req.body.password).length < 8) throw ApiError.badRequest('New password must be at least 8 characters');
    admin.password = String(req.body.password);
  }
  await admin.save();
  req.session.admin.name = admin.name;
  req.flash('success', 'Profile updated');
  res.redirect('/admin/profile');
};
