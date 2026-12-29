const { HomeSection, Category, Product, Testimonial, Blog, Page, ContactMessage } = require('../../models');
const settings = require('../../services/settings.service');
const notify = require('../../services/notification.service');
const { ApiError, ok, paginate, pageMeta } = require('../../utils/http');
const { CARD_FIELDS } = require('./catalog.controller');

exports.publicSettings = async (_req, res) => {
  const [data, pages] = await Promise.all([
    settings.getPublic(),
    Page.find({ isActive: true, showInFooter: true }).select('title slug').sort({ title: 1 }).lean(),
  ]);
  ok(res, { ...data, footerPages: pages });
};

/** Fill a landing-page section with the live data it points to. */
async function hydrateSection(section) {
  const data = section.data || {};
  const limit = Math.min(24, Math.max(1, Number(data.limit) || 8));

  switch (section.type) {
    case 'categories':
      return { ...section, items: await Category.find({ isActive: true, showOnHome: true }).sort({ sortOrder: 1 }).lean() };
    case 'products': {
      const filter = { isActive: true };
      if (data.source === 'featured') filter.isFeatured = true;
      if (data.source === 'bestseller') filter.isBestseller = true;
      if (data.source === 'category' && data.category) filter.category = data.category;
      const items = await Product.find(filter).select(CARD_FIELDS).populate('category', 'name slug').sort({ createdAt: -1 }).limit(limit);
      return { ...section, items };
    }
    case 'testimonials':
      return { ...section, items: await Testimonial.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 }).limit(limit).lean() };
    case 'blogs':
      return {
        ...section,
        items: await Blog.find({ isPublished: true }).select('title slug excerpt coverImage author publishedAt').sort({ publishedAt: -1 }).limit(Math.min(limit, 6)).lean(),
      };
    default:
      return section;
  }
}

exports.home = async (_req, res) => {
  const sections = await HomeSection.find({ isActive: true }).sort({ sortOrder: 1 }).lean();
  ok(res, await Promise.all(sections.map(hydrateSection)));
};

/**
 * Everything the storefront's sitemap.xml lists. Items hidden from Google (noindex) or pointing
 * to another URL (canonical set) are left out.
 */
exports.sitemap = async (_req, res) => {
  const indexable = { 'seo.noindex': { $ne: true }, $or: [{ 'seo.canonical': { $exists: false } }, { 'seo.canonical': '' }, { 'seo.canonical': null }] };
  const [products, categories, blogs, pages] = await Promise.all([
    Product.find({ isActive: true, ...indexable }).select('slug images updatedAt').sort({ updatedAt: -1 }).lean(),
    Category.find({ isActive: true, ...indexable }).select('slug image updatedAt').sort({ sortOrder: 1 }).lean(),
    Blog.find({ isPublished: true, ...indexable }).select('slug coverImage publishedAt updatedAt').sort({ publishedAt: -1 }).lean(),
    Page.find({ isActive: true, ...indexable }).select('slug updatedAt').sort({ title: 1 }).lean(),
  ]);
  ok(res, { products, categories, blogs, pages });
};

exports.listBlogs = async (req, res) => {
  const paging = paginate(req.query, 9);
  const filter = { isPublished: true };
  if (req.query.tag) filter.tags = req.query.tag;
  const [items, total] = await Promise.all([
    Blog.find(filter).select('-content').sort({ publishedAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
    Blog.countDocuments(filter),
  ]);
  ok(res, items, pageMeta(total, paging));
};

exports.getBlog = async (req, res) => {
  const blog = await Blog.findOne({ slug: req.params.slug, isPublished: true }).lean();
  if (!blog) throw ApiError.notFound('Blog post not found');
  const recent = await Blog.find({ isPublished: true, _id: { $ne: blog._id } }).select('title slug coverImage publishedAt').sort({ publishedAt: -1 }).limit(3).lean();
  ok(res, { blog, recent });
};

exports.getPage = async (req, res) => {
  const page = await Page.findOne({ slug: req.params.slug, isActive: true }).lean();
  if (!page) throw ApiError.notFound('Page not found');
  ok(res, page);
};

exports.listTestimonials = async (_req, res) => {
  ok(res, await Testimonial.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 }).lean());
};

exports.contact = async (req, res) => {
  const msg = await ContactMessage.create(req.body);
  notify.emit('admin_contact_message', { name: msg.name, phone: msg.phone || '', email: msg.email || '', message: msg.message, admin_link: '/admin/messages' });
  ok(res, { message: 'Thank you! We will get back to you soon.' }, undefined, 201);
};
