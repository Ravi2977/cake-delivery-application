const { Notification } = require('../../models');
const realtime = require('../../services/realtime.service');

const PER_PAGE = 30;

exports.index = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const filter = { audience: 'admin' };
  const [docs, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PER_PAGE).limit(PER_PAGE).lean(),
    Notification.countDocuments(filter),
  ]);
  res.render('admin/notifications/index', { title: 'Notifications', activeNav: 'notifications', docs, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)), query: req.query });
};

/** Latest notifications for the bell dropdown. */
exports.json = async (_req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ audience: 'admin' }).sort({ createdAt: -1 }).limit(10).lean(),
    Notification.countDocuments({ audience: 'admin', isRead: false }),
  ]);
  res.json({ success: true, items, unread });
};

exports.readAll = async (_req, res) => {
  await Notification.updateMany({ audience: 'admin', isRead: false }, { isRead: true });
  res.json({ success: true });
};

/** Open a notification: mark it read, then go to what it points at. */
exports.open = async (req, res) => {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, audience: 'admin' }, { isRead: true });
  const link = n?.link && n.link.startsWith('/admin') ? n.link : '/admin/notifications';
  res.redirect(link);
};

/** Live stream (Server-Sent Events) that feeds the bell and alert sound. */
exports.stream = (req, res) => realtime.subscribe(req, res);
