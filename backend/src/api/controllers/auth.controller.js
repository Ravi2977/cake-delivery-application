const { User, Notification } = require('../../models');
const { signToken } = require('../../middlewares/auth');
const { ApiError, ok } = require('../../utils/http');

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, addresses: u.addresses });

exports.register = async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists. Please login.');
  const user = await User.create({ name, email, phone, password });
  ok(res, { token: signToken(user), user: publicUser(user) }, undefined, 201);
};

exports.login = async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  if (!user || !user.isActive || !(await user.checkPassword(req.body.password))) {
    throw ApiError.unauthorized('Incorrect email or password');
  }
  ok(res, { token: signToken(user), user: publicUser(user) });
};

exports.me = async (req, res) => ok(res, publicUser(req.user));

exports.updateMe = async (req, res) => {
  const { name, phone, addresses, password, currentPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (addresses) user.addresses = addresses;
  if (password) {
    if (!(await user.checkPassword(currentPassword || ''))) throw ApiError.badRequest('Current password is incorrect');
    user.password = password;
  }
  await user.save();
  ok(res, publicUser(user));
};

exports.myNotifications = async (req, res) => {
  const items = await Notification.find({ audience: 'user', user: req.user._id }).sort({ createdAt: -1 }).limit(30).lean();
  ok(res, items, { unread: items.filter((n) => !n.isRead).length });
};

exports.readNotifications = async (req, res) => {
  await Notification.updateMany({ audience: 'user', user: req.user._id, isRead: false }, { isRead: true });
  ok(res, { message: 'Marked as read' });
};
