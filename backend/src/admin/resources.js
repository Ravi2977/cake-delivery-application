const models = require('../models');
const { uniqueSlug } = require('../utils/slug');
const mail = require('../services/mail.service');

const { Category, Product, CakeOption, Blog, Page, Testimonial, Coupon, Pincode, Review, User, ContactMessage, Admin, HomeSection, NotificationTemplate, NotificationLog } = models;

/**
 * Admin CRUD screens, described as data. The generic resource controller
 * (controllers/resource.controller.js) renders the list + form for each entry.
 *
 * roles      - who may open the screen (superadmin always can)
 * columns    - list table columns: { label, value(doc), type? }  type: image | bool | money | date | badge
 * fields     - form fields (see admin/form.js); may be a function (doc, req) for dynamic forms
 * slugFrom   - auto-generate a unique `slug` from this field
 * canCreate / canEdit / canDelete - default true
 */

const seoFields = [
  { type: 'heading', label: 'SEO (Google & sharing)', help: 'All optional. Blank fields use the name, description and first image automatically. Schema for Google is added automatically too.' },
  { name: 'seo.title', label: 'Meta title', type: 'text', col: 6, help: 'Shown as the blue link in Google. Best under 60 characters.' },
  { name: 'seo.keywords', label: 'Focus keywords', type: 'tags', col: 6, placeholder: 'e.g. eggless cake, birthday cake near me' },
  { name: 'seo.description', label: 'Meta description', type: 'textarea', rows: 2, help: 'Shown under the title in Google. Best 120-160 characters.' },
  { name: 'seo.ogImage', label: 'Share image (WhatsApp / Facebook preview)', type: 'image', col: 6, help: 'Leave empty to use the main image.' },
  { name: 'seo.canonical', label: 'Canonical URL', type: 'text', col: 6, placeholder: 'https://...', help: 'Only if the same content is also at another URL. Normally leave blank.' },
  { name: 'seo.noindex', label: 'Hide from Google (noindex)', type: 'boolean', col: 6 },
  { name: 'seo.schema', label: 'Extra schema (JSON-LD)', type: 'textarea', rows: 6, placeholder: '{\n  "@context": "https://schema.org",\n  "@type": "FAQPage",\n  ...\n}', help: 'Optional, for advanced use (FAQ, Recipe, Event ...). Added next to the automatic schema. Paste JSON only - it is checked when you save.' },
];

const ICONS = ['cake', 'cookie', 'croissant', 'wheat', 'heart', 'leaf', 'truck', 'clock', 'award', 'sparkles', 'gift', 'shield-check', 'chef-hat', 'star', 'hand-heart'];

const HOME_TYPES = {
  hero: 'Hero slider',
  categories: 'Category grid',
  products: 'Product row',
  builder_cta: 'Build-your-cake banner',
  offer_banner: 'Offer banner',
  story: 'Our story',
  features: 'Why choose us',
  testimonials: 'Testimonials',
  blogs: 'Latest blogs',
  gallery: 'Gallery',
  custom_html: 'Custom HTML',
};

/** Extra form fields for each landing-page section type. */
async function homeSectionFields(type) {
  const head = [
    { name: 'title', label: 'Heading', type: 'text', col: 6 },
    { name: 'subtitle', label: 'Sub heading', type: 'text', col: 6 },
  ];
  switch (type) {
    case 'hero':
      return [
        {
          name: 'data.slides', label: 'Slides', type: 'repeater', addLabel: 'Add slide',
          fields: [
            { name: 'eyebrow', label: 'Small text above title', type: 'text', col: 6 },
            { name: 'title', label: 'Title', type: 'text', col: 6 },
            { name: 'subtitle', label: 'Description', type: 'textarea', rows: 2, col: 12 },
            { name: 'buttonText', label: 'Button text', type: 'text', col: 3 },
            { name: 'buttonLink', label: 'Button link', type: 'text', col: 3, placeholder: '/products' },
            { name: 'secondaryText', label: '2nd button text', type: 'text', col: 3 },
            { name: 'secondaryLink', label: '2nd button link', type: 'text', col: 3 },
            { name: 'image', label: 'Image', type: 'image', col: 12 },
          ],
        },
      ];
    case 'products': {
      const categories = await Category.find().sort({ name: 1 }).lean();
      return [
        ...head,
        { name: 'data.source', label: 'Show', type: 'select', required: true, col: 4, options: [{ value: 'bestseller', label: 'Bestsellers' }, { value: 'featured', label: 'Featured products' }, { value: 'latest', label: 'Latest products' }, { value: 'category', label: 'One category' }] },
        { name: 'data.category', label: 'Category (if "One category")', type: 'select', col: 4, options: categories.map((c) => ({ value: c._id, label: c.name })), emptyValue: null },
        { name: 'data.limit', label: 'How many', type: 'number', col: 2, default: 8, min: 1 },
        { name: 'data.viewAllLink', label: '"View all" link', type: 'text', col: 2, placeholder: '/products' },
      ];
    }
    case 'builder_cta':
      return [
        ...head,
        { name: 'data.buttonText', label: 'Button text', type: 'text', col: 4 },
        { name: 'data.points', label: 'Highlights', type: 'tags', col: 8, placeholder: 'Pick your flavour, Choose a shape, Add a message' },
        { name: 'data.image', label: 'Image (optional - a cake illustration is shown by default)', type: 'image' },
      ];
    case 'offer_banner':
      return [
        ...head,
        { name: 'data.couponCode', label: 'Coupon code to display', type: 'text', col: 4 },
        { name: 'data.buttonText', label: 'Button text', type: 'text', col: 4 },
        { name: 'data.buttonLink', label: 'Button link', type: 'text', col: 4 },
        { name: 'data.image', label: 'Image', type: 'image' },
      ];
    case 'story':
      return [
        ...head,
        { name: 'data.content', label: 'Story text', type: 'textarea', rows: 5 },
        { name: 'data.image', label: 'Image', type: 'image' },
        { name: 'data.stats', label: 'Numbers', type: 'repeater', addLabel: 'Add number', fields: [{ name: 'value', label: 'Value', type: 'text', col: 4, placeholder: '10+' }, { name: 'label', label: 'Label', type: 'text', col: 8, placeholder: 'Years of baking' }] },
      ];
    case 'features':
      return [
        ...head,
        { name: 'data.items', label: 'Points', type: 'repeater', addLabel: 'Add point', fields: [{ name: 'icon', label: 'Icon', type: 'select', col: 3, options: ICONS }, { name: 'title', label: 'Title', type: 'text', col: 4 }, { name: 'text', label: 'Text', type: 'text', col: 5 }] },
      ];
    case 'gallery':
      return [...head, { name: 'data.images', label: 'Photos', type: 'images' }, { name: 'data.instagramUrl', label: 'Instagram link', type: 'text' }];
    case 'custom_html':
      return [...head, { name: 'data.html', label: 'HTML', type: 'textarea', rows: 10 }];
    case 'testimonials':
    case 'blogs':
      return [...head, { name: 'data.limit', label: 'How many', type: 'number', col: 3, default: 6, min: 1 }];
    default:
      return head;
  }
}

const resources = {
  categories: {
    model: Category, title: 'Categories', singular: 'Category', roles: ['manager', 'content'],
    searchFields: ['name'], sort: { sortOrder: 1, name: 1 }, slugFrom: 'name',
    columns: [
      { label: '', value: (d) => d.image, type: 'image' },
      { label: 'Name', value: (d) => d.name, strong: true },
      { label: 'Order', value: (d) => d.sortOrder },
      { label: 'On home', value: (d) => d.showOnHome, type: 'bool' },
      { label: 'Active', value: (d) => d.isActive, type: 'bool' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, col: 6 },
      { name: 'sortOrder', label: 'Display order', type: 'number', col: 3, default: 0 },
      { name: 'description', label: 'Description', type: 'textarea', rows: 2 },
      { name: 'image', label: 'Image', type: 'image' },
      { name: 'showOnHome', label: 'Show on landing page', type: 'boolean', col: 3, default: true },
      { name: 'isActive', label: 'Active', type: 'boolean', col: 3, default: true },
      ...seoFields,
    ],
    async beforeDelete(doc) {
      if (await Product.exists({ category: doc._id })) throw Object.assign(new Error('Move or delete the products in this category first'), { status: 400 });
    },
  },

  products: {
    model: Product, title: 'Products', singular: 'Product', roles: ['manager', 'content'],
    searchFields: ['name', 'tags'], sort: { createdAt: -1 }, populate: 'category', slugFrom: 'name',
    filters: async () => [{ name: 'category', label: 'All categories', options: (await Category.find().sort({ name: 1 }).lean()).map((c) => ({ value: c._id, label: c.name })) }],
    columns: [
      { label: '', value: (d) => d.images?.[0], type: 'image' },
      { label: 'Name', value: (d) => d.name, strong: true, sub: (d) => d.category?.name },
      { label: 'Price', value: (d) => (d.variants.length > 1 ? `from Rs. ${d.minPrice}` : `Rs. ${d.minPrice}`) },
      { label: 'Stock', value: (d) => d.variants.reduce((s, v) => s + v.stock, 0), badge: (d) => (d.variants.some((v) => v.stock <= 5) ? 'warn' : '') },
      { label: 'Type', value: (d) => (d.isAddon ? 'Add-on' : d.dietary === 'eggless' ? 'Eggless' : 'Contains egg'), type: 'badge' },
      { label: 'Bestseller', value: (d) => d.isBestseller, type: 'bool' },
      { label: 'Active', value: (d) => d.isActive, type: 'bool' },
    ],
    fields: async () => [
      { name: 'name', label: 'Product name', type: 'text', required: true, col: 8 },
      { name: 'category', label: 'Category', type: 'select', required: true, col: 4, options: (await Category.find().sort({ name: 1 }).lean()).map((c) => ({ value: c._id, label: c.name })) },
      { name: 'shortDescription', label: 'Short description', type: 'text', help: 'One line shown on product cards' },
      { name: 'description', label: 'Full description', type: 'richtext' },
      { name: 'images', label: 'Photos', type: 'images', help: 'First photo is the main one' },
      {
        name: 'variants', label: 'Sizes & prices', type: 'repeater', addLabel: 'Add size', help: 'e.g. 500 g / 1 kg for cakes, 250 g / 500 g for biscuits and namkeen',
        fields: [
          { name: 'label', label: 'Size / weight', type: 'text', col: 3, placeholder: '500 g' },
          { name: 'price', label: 'Price (Rs.)', type: 'number', col: 3, min: 0 },
          { name: 'mrp', label: 'MRP (optional)', type: 'number', col: 2, min: 0 },
          { name: 'stock', label: 'Stock', type: 'number', col: 2, default: 100, min: 0 },
          { name: 'sku', label: 'SKU', type: 'text', col: 2 },
        ],
      },
      { type: 'heading', label: 'Food details' },
      { name: 'dietary', label: 'Egg / Eggless', type: 'select', required: true, col: 4, options: [{ value: 'eggless', label: 'Eggless (pure veg)' }, { value: 'egg', label: 'Contains egg' }] },
      { name: 'shelfLife', label: 'Shelf life', type: 'text', col: 4, placeholder: '2 days refrigerated' },
      { name: 'allergens', label: 'Allergens', type: 'text', col: 4, placeholder: 'Milk, nuts, gluten' },
      { name: 'ingredients', label: 'Ingredients', type: 'textarea', rows: 2 },
      { name: 'tags', label: 'Tags', type: 'tags', help: 'Helps search: birthday, chocolate, gift' },
      { type: 'heading', label: 'Options' },
      { name: 'isBestseller', label: 'Bestseller', type: 'boolean', col: 3 },
      { name: 'isFeatured', label: 'Featured', type: 'boolean', col: 3 },
      { name: 'allowCakeMessage', label: 'Ask for message on cake', type: 'boolean', col: 3 },
      { name: 'allowUrgent', label: 'Available for urgent orders', type: 'boolean', col: 3, default: true },
      { name: 'isAddon', label: 'Checkout add-on (candles, toppers...)', type: 'boolean', col: 6, help: 'Add-ons are also suggested in the cart' },
      { name: 'isActive', label: 'Active', type: 'boolean', col: 3, default: true },
      ...seoFields,
    ],
  },

  'cake-options': {
    model: CakeOption, title: 'Cake Builder Options', singular: 'Option', roles: ['manager'],
    searchFields: ['name'], sort: { type: 1, sortOrder: 1 },
    filters: async () => [{ name: 'type', label: 'All steps', options: CakeOption.TYPES.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) })) }],
    columns: [
      { label: 'Step', value: (d) => d.type, type: 'badge' },
      { label: 'Name', value: (d) => d.name, strong: true, swatch: (d) => d.colorHex },
      { label: 'Charge', value: (d) => (d.price ? `Rs. ${d.price}${d.priceType === 'perKg' ? ' / kg' : ''}` : 'Free') },
      { label: 'Weight', value: (d) => (d.type === 'size' ? `${d.weightKg} kg` : '') },
      { label: 'Order', value: (d) => d.sortOrder },
      { label: 'Active', value: (d) => d.isActive, type: 'bool' },
    ],
    fields: [
      { name: 'type', label: 'Step', type: 'select', required: true, col: 4, options: CakeOption.TYPES.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) })) },
      { name: 'name', label: 'Name', type: 'text', required: true, col: 5, placeholder: 'Red Velvet' },
      { name: 'sortOrder', label: 'Order', type: 'number', col: 3, default: 0 },
      { name: 'priceType', label: 'Charge type', type: 'select', required: true, col: 4, options: [{ value: 'fixed', label: 'Fixed amount' }, { value: 'perKg', label: 'Per kg (x cake weight)' }], help: 'Flavours are usually per kg; shapes and toppings fixed' },
      { name: 'price', label: 'Charge (Rs.)', type: 'number', col: 4, default: 0, min: 0, required: true },
      { name: 'colorHex', label: 'Preview colour', type: 'color', col: 4, help: 'Used in the live cake preview (flavour, frosting, colour)' },
      { name: 'description', label: 'Short note', type: 'text' },
      { type: 'heading', label: 'Only for certain steps' },
      { name: 'weightKg', label: 'Weight in kg (Size step)', type: 'number', col: 3, min: 0 },
      { name: 'serves', label: 'Serves (Size step)', type: 'text', col: 3, placeholder: '8-10 people' },
      { name: 'tiers', label: 'Tiers (Shape step)', type: 'number', col: 3, default: 1, min: 1 },
      { name: 'code', label: 'Preview code', type: 'text', col: 3, help: 'Shape: round, square, heart. Topping: cherries, sprinkles, strawberries, chocochips, flowers, candles, drip, macarons' },
      { name: 'isActive', label: 'Active', type: 'boolean', col: 3, default: true },
    ],
  },

  'home-sections': {
    model: HomeSection, title: 'Landing Page', singular: 'Section', roles: ['content'],
    sort: { sortOrder: 1 }, listView: 'admin/home/index', perPage: 100, types: HOME_TYPES,
    fields: async (doc, req) => {
      const type = doc?.type || req.query.type || req.body?.type;
      return [
        { name: 'name', label: 'Section name (only for you)', type: 'text', required: true, col: 6, default: HOME_TYPES[type] },
        { name: 'type', label: 'Type', type: 'text', readonly: true, col: 3, default: type },
        { name: 'isActive', label: 'Visible on site', type: 'boolean', col: 3, default: true },
        ...(await homeSectionFields(type)),
      ];
    },
    async beforeSave(data, doc, req) {
      if (!doc) {
        const type = req.query.type;
        if (!HOME_TYPES[type]) throw Object.assign(new Error('Unknown section type'), { status: 400 });
        data.type = type;
        data.sortOrder = (await HomeSection.countDocuments()) + 1;
      }
    },
  },

  blogs: {
    model: Blog, title: 'Blog Posts', singular: 'Post', roles: ['content'],
    searchFields: ['title'], sort: { publishedAt: -1 }, slugFrom: 'title',
    columns: [
      { label: '', value: (d) => d.coverImage, type: 'image' },
      { label: 'Title', value: (d) => d.title, strong: true, sub: (d) => d.author },
      { label: 'Published', value: (d) => d.publishedAt, type: 'date' },
      { label: 'Live', value: (d) => d.isPublished, type: 'bool' },
    ],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, col: 8 },
      { name: 'author', label: 'Author', type: 'text', col: 4, default: 'Team' },
      { name: 'excerpt', label: 'Short summary', type: 'textarea', rows: 2 },
      { name: 'coverImage', label: 'Cover image', type: 'image' },
      { name: 'content', label: 'Content', type: 'richtext' },
      { name: 'tags', label: 'Tags', type: 'tags', col: 6 },
      { name: 'publishedAt', label: 'Publish date', type: 'datetime', col: 3 },
      { name: 'isPublished', label: 'Published', type: 'boolean', col: 3, default: true },
      ...seoFields,
    ],
    beforeSave(data) {
      if (!data.publishedAt) data.publishedAt = new Date();
    },
  },

  pages: {
    model: Page, title: 'Pages', singular: 'Page', roles: ['content'],
    searchFields: ['title'], sort: { title: 1 }, slugFrom: 'title',
    columns: [
      { label: 'Title', value: (d) => d.title, strong: true, sub: (d) => `/${d.slug}` },
      { label: 'In footer', value: (d) => d.showInFooter, type: 'bool' },
      { label: 'Active', value: (d) => d.isActive, type: 'bool' },
    ],
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true },
      { name: 'content', label: 'Content', type: 'richtext' },
      { name: 'showInFooter', label: 'Show link in footer', type: 'boolean', col: 3, default: true },
      { name: 'isActive', label: 'Active', type: 'boolean', col: 3, default: true },
      ...seoFields,
    ],
  },

  testimonials: {
    model: Testimonial, title: 'Testimonials', singular: 'Testimonial', roles: ['content', 'manager'],
    searchFields: ['name'], sort: { sortOrder: 1, createdAt: -1 },
    columns: [
      { label: '', value: (d) => d.avatar, type: 'image' },
      { label: 'Name', value: (d) => d.name, strong: true, sub: (d) => d.location },
      { label: 'Rating', value: (d) => `${d.rating} / 5` },
      { label: 'Message', value: (d) => (d.message.length > 70 ? `${d.message.slice(0, 70)}...` : d.message) },
      { label: 'Active', value: (d) => d.isActive, type: 'bool' },
    ],
    fields: [
      { name: 'name', label: 'Customer name', type: 'text', required: true, col: 5 },
      { name: 'location', label: 'City / occasion', type: 'text', col: 4 },
      { name: 'rating', label: 'Rating', type: 'select', required: true, col: 3, options: [5, 4, 3, 2, 1], default: 5 },
      { name: 'message', label: 'Message', type: 'textarea', required: true, rows: 3 },
      { name: 'avatar', label: 'Photo (optional)', type: 'image' },
      { name: 'sortOrder', label: 'Order', type: 'number', col: 3, default: 0 },
      { name: 'isActive', label: 'Active', type: 'boolean', col: 3, default: true },
    ],
  },

  coupons: {
    model: Coupon, title: 'Coupons', singular: 'Coupon', roles: ['manager'],
    searchFields: ['code'], sort: { createdAt: -1 },
    columns: [
      { label: 'Code', value: (d) => d.code, strong: true, sub: (d) => d.description },
      { label: 'Discount', value: (d) => (d.type === 'percent' ? `${d.value}%` : `Rs. ${d.value}`) },
      { label: 'Min order', value: (d) => (d.minOrder ? `Rs. ${d.minOrder}` : '-') },
      { label: 'Used', value: (d) => `${d.usedCount}${d.usageLimit ? ` / ${d.usageLimit}` : ''}` },
      { label: 'Expires', value: (d) => d.expiresAt, type: 'date' },
      { label: 'Active', value: (d) => d.isActive, type: 'bool' },
    ],
    fields: [
      { name: 'code', label: 'Code', type: 'text', required: true, col: 4, placeholder: 'DIWALI20' },
      { name: 'description', label: 'Description', type: 'text', col: 8, placeholder: '20% off on all cakes' },
      { name: 'type', label: 'Type', type: 'select', required: true, col: 3, options: [{ value: 'percent', label: 'Percent %' }, { value: 'flat', label: 'Flat Rs.' }] },
      { name: 'value', label: 'Value', type: 'number', required: true, col: 3, min: 0 },
      { name: 'minOrder', label: 'Min order (Rs.)', type: 'number', col: 3, default: 0, min: 0 },
      { name: 'maxDiscount', label: 'Max discount (Rs., 0 = no cap)', type: 'number', col: 3, default: 0, min: 0 },
      { name: 'startsAt', label: 'Starts', type: 'datetime', col: 4 },
      { name: 'expiresAt', label: 'Expires', type: 'datetime', col: 4 },
      { name: 'usageLimit', label: 'Total uses (0 = unlimited)', type: 'number', col: 4, default: 0, min: 0 },
      { name: 'isActive', label: 'Active', type: 'boolean', col: 3, default: true },
    ],
    beforeSave(data) {
      data.code = String(data.code || '').toUpperCase().replace(/\s+/g, '');
    },
  },

  pincodes: {
    model: Pincode, title: 'Delivery Pincodes', singular: 'Pincode', roles: ['manager'],
    searchFields: ['pincode', 'area'], sort: { pincode: 1 },
    intro: 'Home delivery is offered only to the pincodes listed here. Customers from any other pincode are asked to pick up from the shop.',
    columns: [
      { label: 'Pincode', value: (d) => d.pincode, strong: true, sub: (d) => d.area },
      { label: 'Delivery charge', value: (d) => (d.deliveryCharge ? `Rs. ${d.deliveryCharge}` : 'Free') },
      { label: 'Min order', value: (d) => (d.minOrder ? `Rs. ${d.minOrder}` : '-') },
      { label: 'Free above', value: (d) => (d.freeDeliveryAbove ? `Rs. ${d.freeDeliveryAbove}` : '-') },
      { label: 'Urgent', value: (d) => d.allowUrgent, type: 'bool' },
      { label: 'Active', value: (d) => d.isActive, type: 'bool' },
    ],
    fields: [
      { name: 'pincode', label: 'Pincode', type: 'text', required: true, col: 4, placeholder: '110001' },
      { name: 'area', label: 'Area name', type: 'text', col: 8, placeholder: 'Connaught Place' },
      { name: 'deliveryCharge', label: 'Delivery charge (Rs.)', type: 'number', col: 4, default: 0, min: 0 },
      { name: 'minOrder', label: 'Minimum order (Rs.)', type: 'number', col: 4, default: 0, min: 0 },
      { name: 'freeDeliveryAbove', label: 'Free delivery above (Rs., 0 = never)', type: 'number', col: 4, default: 0, min: 0 },
      { name: 'allowUrgent', label: 'Urgent delivery available', type: 'boolean', col: 4, default: true },
      { name: 'isActive', label: 'Active', type: 'boolean', col: 4, default: true },
    ],
  },

  reviews: {
    model: Review, title: 'Reviews', singular: 'Review', roles: ['manager', 'content'],
    sort: { createdAt: -1 }, populate: 'product', canCreate: false,
    columns: [
      { label: 'Product', value: (d) => d.product?.name || '(deleted)', strong: true },
      { label: 'By', value: (d) => d.name },
      { label: 'Rating', value: (d) => `${d.rating} / 5` },
      { label: 'Comment', value: (d) => d.comment || '' },
      { label: 'Date', value: (d) => d.createdAt, type: 'date' },
      { label: 'Approved', value: (d) => d.isApproved, type: 'bool' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, col: 6 },
      { name: 'rating', label: 'Rating', type: 'select', required: true, col: 3, options: [5, 4, 3, 2, 1] },
      { name: 'isApproved', label: 'Approved (visible on site)', type: 'boolean', col: 3 },
      { name: 'comment', label: 'Comment', type: 'textarea', rows: 3 },
    ],
    afterSave: (doc) => Review.syncProductRating(doc.product),
    afterDelete: (doc) => Review.syncProductRating(doc.product),
  },

  customers: {
    model: User, title: 'Customers', singular: 'Customer', roles: ['manager'],
    searchFields: ['name', 'email', 'phone'], sort: { createdAt: -1 }, canCreate: false, canDelete: false,
    columns: [
      { label: 'Name', value: (d) => d.name, strong: true },
      { label: 'Email', value: (d) => d.email },
      { label: 'Phone', value: (d) => d.phone || '-' },
      { label: 'Joined', value: (d) => d.createdAt, type: 'date' },
      { label: 'Active', value: (d) => d.isActive, type: 'bool' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, col: 6 },
      { name: 'phone', label: 'Phone', type: 'text', col: 6 },
      { name: 'isActive', label: 'Account active (can login)', type: 'boolean', col: 6 },
    ],
  },

  messages: {
    model: ContactMessage, title: 'Contact Messages', singular: 'Message', roles: ['manager', 'content'],
    searchFields: ['name', 'email', 'phone'], sort: { createdAt: -1 }, canCreate: false,
    columns: [
      { label: 'From', value: (d) => d.name, strong: true, sub: (d) => [d.phone, d.email].filter(Boolean).join(' | ') },
      { label: 'Message', value: (d) => d.message },
      { label: 'Date', value: (d) => d.createdAt, type: 'date' },
      { label: 'Read', value: (d) => d.isRead, type: 'bool' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', readonly: true, col: 4 },
      { name: 'phone', label: 'Phone', type: 'text', readonly: true, col: 4 },
      { name: 'email', label: 'Email', type: 'text', readonly: true, col: 4 },
      { name: 'message', label: 'Message', type: 'textarea', rows: 6 },
      { name: 'isRead', label: 'Marked as read', type: 'boolean', col: 4, default: true },
    ],
  },

  admins: {
    model: Admin, title: 'Admin Users', singular: 'Admin', roles: [],
    searchFields: ['name', 'email'], sort: { createdAt: 1 },
    intro: 'Owner (superadmin) can do everything. Manager handles orders, products and delivery. Content handles the landing page, blog and photos.',
    columns: [
      { label: 'Name', value: (d) => d.name, strong: true, sub: (d) => d.email },
      { label: 'Role', value: (d) => d.role, type: 'badge' },
      { label: 'Last login', value: (d) => d.lastLoginAt, type: 'date' },
      { label: 'Active', value: (d) => d.isActive, type: 'bool' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, col: 6 },
      { name: 'email', label: 'Email', type: 'email', required: true, col: 6 },
      { name: 'role', label: 'Role', type: 'select', required: true, col: 4, options: [{ value: 'superadmin', label: 'Owner (full access)' }, { value: 'manager', label: 'Manager (orders & products)' }, { value: 'content', label: 'Content (pages, blog, photos)' }] },
      { name: 'password', label: 'Password', type: 'password', col: 4, placeholder: 'Leave blank to keep current', help: 'Minimum 8 characters' },
      { name: 'isActive', label: 'Active', type: 'boolean', col: 4, default: true },
    ],
    async beforeSave(data, doc, req) {
      if (!doc && !data.password) throw Object.assign(new Error('Password is required for a new admin'), { status: 400 });
      if (data.password && data.password.length < 8) throw Object.assign(new Error('Password must be at least 8 characters'), { status: 400 });
      const isSelf = doc && String(doc._id) === String(req.session.admin.id);
      if (isSelf && (data.role !== 'superadmin' || !data.isActive)) throw Object.assign(new Error('You cannot remove your own owner access'), { status: 400 });
    },
    async beforeDelete(doc, req) {
      if (String(doc._id) === String(req.session.admin.id)) throw Object.assign(new Error('You cannot delete your own account'), { status: 400 });
    },
  },

  'notification-templates': {
    model: NotificationTemplate, title: 'Notification Templates', singular: 'Template', roles: [],
    sort: { audience: -1, name: 1 }, canCreate: false, canDelete: false, perPage: 50,
    intro: 'Edit the wording of every notification. Words in {curly_brackets} are replaced automatically.',
    columns: [
      { label: 'Notification', value: (d) => d.name, strong: true, sub: (d) => d.subject },
      { label: 'Goes to', value: (d) => d.audience, type: 'badge' },
      { label: 'Email', value: (d) => d.emailEnabled, type: 'bool' },
      { label: 'In-app', value: (d) => d.inAppEnabled, type: 'bool' },
    ],
    fields: (doc) => [
      { name: 'name', label: 'Notification', type: 'text', readonly: true, col: 8 },
      { name: 'audience', label: 'Goes to', type: 'text', readonly: true, col: 4 },
      { name: 'subject', label: 'Subject / title', type: 'text', required: true },
      { name: 'body', label: 'Message', type: 'textarea', rows: 9, required: true, help: `Available: ${doc?.variables || ''}` },
      { name: 'emailEnabled', label: 'Send email', type: 'boolean', col: 4 },
      { name: 'inAppEnabled', label: 'Show in-app notification', type: 'boolean', col: 4 },
    ],
  },

  'notification-logs': {
    model: NotificationLog, title: 'Notification Log', singular: 'Log', roles: [],
    searchFields: ['to', 'subject', 'orderNo'], sort: { createdAt: -1 }, canCreate: false, canEdit: false,
    intro: 'Every email the system tried to send. "skipped" usually means SMTP is not configured yet (Settings > Notifications).',
    columns: [
      { label: 'When', value: (d) => d.createdAt, type: 'datetime' },
      { label: 'To', value: (d) => d.to, strong: true },
      { label: 'Subject', value: (d) => d.subject, sub: (d) => d.error },
      { label: 'Status', value: (d) => d.status, type: 'badge', badge: (d) => ({ sent: 'ok', failed: 'danger', skipped: 'warn' }[d.status]) },
    ],
    rowActions: [
      {
        key: 'resend', label: 'Resend', icon: 'send',
        async run(doc) {
          const result = await mail.send({ to: doc.to, subject: doc.subject, text: doc.body });
          await NotificationLog.create({ channel: 'email', event: doc.event, to: doc.to, subject: doc.subject, body: doc.body, status: result.status, error: result.error, orderNo: doc.orderNo });
          return result.status === 'sent' ? 'Email sent again' : `Could not send: ${result.error}`;
        },
      },
    ],
  },
};

for (const [key, resource] of Object.entries(resources)) resource.key = key;

/** Apply slug generation for resources that declare `slugFrom`. */
async function applySlug(resource, data, doc) {
  // The slug is created once and then kept, so links shared earlier never break when an item is renamed.
  if (!resource.slugFrom || doc) return;
  data.slug = await uniqueSlug(resource.model, data[resource.slugFrom]);
}

module.exports = { resources, applySlug, HOME_TYPES };
