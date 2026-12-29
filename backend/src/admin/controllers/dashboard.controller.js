const { Order, Product, User, ContactMessage, Review } = require('../../models');
const settings = require('../../services/settings.service');

const LIVE = { $nin: ['cancelled', 'rejected', 'pending_payment', 'pending_approval'] };
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

exports.index = async (_req, res) => {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const chartStart = new Date(startOfToday);
  chartStart.setDate(chartStart.getDate() - 13);
  const { lowStockThreshold, shopOpen } = await settings.get('order');

  const sum = async (match) => {
    const [row] = await Order.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: '$charges.total' }, count: { $sum: 1 } } }]);
    return row || { total: 0, count: 0 };
  };

  const [today, month, toPrepare, awaitingApproval, customers, daily, recent, dueToday, lowStock, unreadMessages, pendingReviews, topProducts] = await Promise.all([
    sum({ createdAt: { $gte: startOfToday }, status: LIVE }),
    sum({ createdAt: { $gte: startOfMonth }, status: LIVE }),
    Order.countDocuments({ status: { $in: ['placed', 'confirmed', 'baking'] } }),
    Order.countDocuments({ status: 'pending_approval' }),
    User.countDocuments(),
    Order.aggregate([
      { $match: { createdAt: { $gte: chartStart }, status: LIVE } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } }, total: { $sum: '$charges.total' }, count: { $sum: 1 } } },
    ]),
    Order.find().sort({ createdAt: -1 }).limit(8).lean(),
    Order.find({ 'slot.date': ymd(now), status: { $in: ['placed', 'confirmed', 'baking', 'ready', 'out_for_delivery'] } }).sort({ isUrgent: -1, 'slot.start': 1 }).limit(10).lean(),
    Product.find({ isActive: true, 'variants.stock': { $lte: lowStockThreshold } }).select('name variants').limit(6).lean(),
    ContactMessage.countDocuments({ isRead: false }),
    Review.countDocuments({ isApproved: false }),
    Order.aggregate([
      { $match: { createdAt: { $gte: startOfMonth }, status: LIVE } },
      { $unwind: '$items' },
      { $group: { _id: '$items.name', qty: { $sum: '$items.qty' }, revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } } } },
      { $sort: { qty: -1 } },
      { $limit: 5 },
    ]),
  ]);

  // Fill missing days so the chart always shows 14 points.
  const byDay = new Map(daily.map((d) => [d._id, d]));
  const chart = Array.from({ length: 14 }, (_v, i) => {
    const d = new Date(chartStart);
    d.setDate(d.getDate() + i);
    const row = byDay.get(ymd(d));
    return { label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), total: row?.total || 0, count: row?.count || 0 };
  });

  res.render('admin/dashboard', {
    title: 'Dashboard',
    activeNav: 'dashboard',
    stats: { today, month, toPrepare, awaitingApproval, customers, unreadMessages, pendingReviews },
    chart,
    recent,
    dueToday,
    lowStock: lowStock.map((p) => ({ ...p, low: p.variants.filter((v) => v.stock <= lowStockThreshold) })),
    topProducts,
    shopOpen,
  });
};
