const { Media } = require('../../models');
const media = require('../../services/media.service');
const settings = require('../../services/settings.service');
const { escapeRegex } = require('../../utils/http');

const PER_PAGE = 30;

async function query(req) {
  const q = String(req.query.q || '').trim();
  const filter = q ? { $or: [{ originalName: new RegExp(escapeRegex(q), 'i') }, { alt: new RegExp(escapeRegex(q), 'i') }] } : {};
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const [items, total] = await Promise.all([
    Media.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PER_PAGE).limit(PER_PAGE).lean(),
    Media.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PER_PAGE)), q };
}

exports.index = async (req, res) => {
  const { driver } = await settings.get('storage');
  res.render('admin/media/index', { title: 'Media Library', activeNav: 'media', driver, ...(await query(req)), query: req.query });
};

/** JSON feed for the image picker used inside forms. */
exports.json = async (req, res) => res.json({ success: true, ...(await query(req)) });

exports.upload = async (req, res) => {
  const files = req.files || [];
  if (!files.length) return res.status(400).json({ success: false, message: 'No file received' });
  const saved = [];
  for (const file of files) {
    // eslint-disable-next-line no-await-in-loop
    saved.push(await media.upload(file, { adminId: req.session.admin.id }));
  }
  res.json({ success: true, items: saved });
};

exports.updateAlt = async (req, res) => {
  await Media.updateOne({ _id: req.params.id }, { alt: String(req.body.alt || '').slice(0, 200) });
  res.json({ success: true });
};

exports.remove = async (req, res) => {
  await media.remove(req.params.id);
  res.json({ success: true });
};
