const { Category, Product, Review, Pincode } = require('../../models');
const settings = require('../../services/settings.service');
const notify = require('../../services/notification.service');
const { ApiError, ok, paginate, pageMeta, escapeRegex } = require('../../utils/http');

const CARD_FIELDS = 'name slug images variants dietary shortDescription isBestseller isFeatured isAddon allowCakeMessage ratingAvg ratingCount category';

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { 'variants.0.price': 1 },
  price_desc: { 'variants.0.price': -1 },
  popular: { isBestseller: -1, ratingAvg: -1, createdAt: -1 },
};

exports.listCategories = async (_req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  ok(res, categories);
};

exports.getCategory = async (req, res) => {
  const category = await Category.findOne({ slug: req.params.slug, isActive: true }).lean();
  if (!category) throw ApiError.notFound('Category not found');
  ok(res, category);
};

exports.listProducts = async (req, res) => {
  const { category, search, dietary, featured, bestseller, addon, sort = 'popular' } = req.query;
  // Add-ons are listed with everything else; `addon=true` / `addon=false` narrows the list (the cart uses addon=true).
  const filter = { isActive: true };
  if (addon === 'true') filter.isAddon = true;
  if (addon === 'false') filter.isAddon = false;

  if (category) {
    const cat = await Category.findOne({ slug: category, isActive: true }).select('_id').lean();
    if (!cat) return ok(res, [], pageMeta(0, paginate(req.query)));
    filter.category = cat._id;
  }
  if (search) {
    // Spaces and hyphens are interchangeable, so "add ons", "add-ons" and "addons" all match "Party Add-ons".
    const chars = [...String(search).slice(0, 60).replace(/[\s-]+/g, '')].map(escapeRegex);
    const rx = new RegExp(chars.join('[\\s-]*'), 'i');
    // Also match products whose category name matches, e.g. "add ons" finds everything in "Party Add-ons".
    const cats = await Category.find({ name: rx, isActive: true }).select('_id').lean();
    filter.$or = [{ name: rx }, { tags: rx }, { shortDescription: rx }, ...(cats.length ? [{ category: { $in: cats.map((c) => c._id) } }] : [])];
  }
  if (dietary === 'eggless') filter.dietary = 'eggless';
  if (featured === 'true') filter.isFeatured = true;
  if (bestseller === 'true') filter.isBestseller = true;

  const paging = paginate(req.query);
  const [items, total] = await Promise.all([
    Product.find(filter).select(CARD_FIELDS).populate('category', 'name slug').sort(SORTS[sort] || SORTS.popular).skip(paging.skip).limit(paging.limit),
    Product.countDocuments(filter),
  ]);
  ok(res, items, pageMeta(total, paging));
};

exports.getProduct = async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, isActive: true }).populate('category', 'name slug');
  if (!product) throw ApiError.notFound('Product not found');
  const [related, reviews] = await Promise.all([
    Product.find({ category: product.category._id, _id: { $ne: product._id }, isActive: true, isAddon: false }).select(CARD_FIELDS).limit(4),
    Review.find({ product: product._id, isApproved: true }).sort({ createdAt: -1 }).limit(20).select('name rating comment createdAt').lean(),
  ]);
  ok(res, { product, related, reviews });
};

exports.createReview = async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, isActive: true }).select('name');
  if (!product) throw ApiError.notFound('Product not found');
  const review = await Review.create({
    product: product._id,
    user: req.user?._id,
    name: req.user?.name || req.body.name,
    rating: req.body.rating,
    comment: req.body.comment,
  });
  notify.emit('admin_new_review', { name: review.name, product_name: product.name, rating: review.rating, comment: review.comment || '', admin_link: '/admin/reviews' });
  ok(res, { message: 'Thank you! Your review will appear once it is approved.' }, undefined, 201);
};

exports.checkPincode = async (req, res) => {
  const pin = await Pincode.findOne({ pincode: String(req.params.pincode).trim(), isActive: true }).lean();
  const { pickupEnabled, pickupAddress } = await settings.get('order');
  if (!pin) {
    return ok(res, {
      serviceable: false,
      pickupEnabled,
      pickupAddress,
      message: pickupEnabled ? 'We do not deliver here yet, but you can pick up your order from our shop.' : 'Sorry, we do not deliver to this pincode yet.',
    });
  }
  ok(res, {
    serviceable: true,
    pincode: pin.pincode,
    area: pin.area,
    deliveryCharge: pin.deliveryCharge,
    minOrder: pin.minOrder,
    freeDeliveryAbove: pin.freeDeliveryAbove,
    allowUrgent: pin.allowUrgent,
    pickupEnabled,
    message: pin.deliveryCharge > 0 ? `Delivery available - Rs. ${pin.deliveryCharge}` : 'Free delivery available',
  });
};

exports.CARD_FIELDS = CARD_FIELDS;
