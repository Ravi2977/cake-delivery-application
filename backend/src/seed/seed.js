/* eslint-disable no-await-in-loop */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const models = require('../models');
const notify = require('../services/notification.service');
const { toSlug } = require('../utils/slug');
const art = require('./art');

const { Admin, Category, Product, CakeOption, Pincode, Testimonial, Blog, Page, HomeSection, Coupon } = models;
const SEED_DIR = path.join(__dirname, '..', '..', 'public', 'seed');

/** Write a placeholder illustration and return its public URL. */
function image(name, svg) {
  fs.mkdirSync(SEED_DIR, { recursive: true });
  fs.writeFileSync(path.join(SEED_DIR, `${name}.svg`), svg);
  return `/seed/${name}.svg`;
}

async function seedAdmin() {
  if (await Admin.exists({})) return;
  const email = process.env.ADMIN_EMAIL || 'admin@example.com';
  let password = process.env.ADMIN_PASSWORD;
  const generated = !password;
  if (generated) password = crypto.randomBytes(9).toString('base64url');
  await Admin.create({ name: 'Shop Owner', email, password, role: 'superadmin' });
  console.log(`[seed] admin created: ${email}`);
  if (generated) console.log(`[seed] generated admin password (shown once): ${password}`);
}

async function seedCatalogue() {
  const cats = {};
  const categoryData = [
    ['Cakes', 'Fresh cream, chocolate and designer cakes for every celebration', art.cake({})],
    ['Cupcakes & Pastries', 'Little treats, big smiles', art.cupcake({})],
    ['Cookies & Biscuits', 'Hand-rolled, slow-baked, crunchy', art.cookie({})],
    ['Namkeen & Mixtures', 'Small-batch savoury mixtures made in pure oil', art.namkeen({})],
    ['Breads & Buns', 'Baked fresh every morning', art.bread({})],
    ['Party Add-ons', 'Candles, toppers and more', art.candles({})],
  ];
  for (const [i, [name, description, svg]] of categoryData.entries()) {
    cats[name] = await Category.create({ name, slug: toSlug(name), description, image: image(`cat-${toSlug(name)}`, svg), sortOrder: i + 1, showOnHome: name !== 'Party Add-ons' });
  }

  const cakeSizes = (base) => [
    { label: '500 g', price: base, mrp: Math.round(base * 1.1), stock: 25 },
    { label: '1 kg', price: Math.round(base * 1.9), mrp: Math.round(base * 2.1), stock: 20 },
    { label: '2 kg', price: Math.round(base * 3.7), stock: 10 },
  ];
  const packs = (base) => [
    { label: '250 g', price: base, stock: 60 },
    { label: '500 g', price: Math.round(base * 1.9), mrp: base * 2, stock: 40 },
  ];

  const products = [
    { name: 'Belgian Chocolate Truffle Cake', cat: 'Cakes', svg: art.cake({ bg: '#F3E0D2', sponge: '#4A2C2A', frosting: '#6B3A2A', filling: '#3B2220', topping: '#D6336C' }), variants: cakeSizes(549), short: 'Rich dark chocolate ganache layered on soft chocolate sponge', best: true, feat: true, msg: true, tags: ['chocolate', 'birthday'] },
    { name: 'Red Velvet Cream Cheese Cake', cat: 'Cakes', svg: art.cake({ bg: '#FCE4EC', sponge: '#A61E3A', frosting: '#FFF8F1', filling: '#FFF8F1', topping: '#A61E3A' }), variants: cakeSizes(599), short: 'Velvety red sponge with tangy cream cheese frosting', best: true, msg: true, tags: ['anniversary', 'red velvet'] },
    { name: 'Fresh Pineapple Cake', cat: 'Cakes', svg: art.cake({ bg: '#FFF8E1', sponge: '#F3D7A6', frosting: '#FFFFFF', filling: '#FFD54F', topping: '#F4B400' }), variants: cakeSizes(449), short: 'Light vanilla sponge, fresh cream and juicy pineapple', feat: true, msg: true, tags: ['fruit', 'birthday'] },
    { name: 'Butterscotch Crunch Cake', cat: 'Cakes', svg: art.cake({ bg: '#FFF3E0', sponge: '#E0B070', frosting: '#F6D9A8', filling: '#C98A4B', topping: '#C98A4B' }), variants: cakeSizes(479), short: 'Caramel cream with crunchy praline in every bite', best: true, msg: true, tags: ['butterscotch'] },
    { name: 'Black Forest Cake', cat: 'Cakes', svg: art.cake({ bg: '#EFEBE9', sponge: '#4A2C2A', frosting: '#FFFFFF', filling: '#D6336C', topping: '#B71C1C' }), variants: cakeSizes(499), short: 'Classic chocolate sponge, whipped cream and cherries', msg: true, tags: ['classic', 'cherry'] },
    { name: 'Blueberry Cheesecake', cat: 'Cakes', svg: art.cake({ bg: '#EDE7F6', sponge: '#F3D7A6', frosting: '#5E4B9A', filling: '#FFF8F1', topping: '#3F2E7A' }), variants: cakeSizes(749), short: 'Baked cheesecake on a buttery biscuit base', feat: true, dietary: 'egg', tags: ['cheesecake'] },
    { name: 'Chocolate Fudge Cupcakes', cat: 'Cupcakes & Pastries', svg: art.cupcake({ bg: '#F3E0D2', wrapper: '#4A2C2A', frosting: '#6B3A2A' }), variants: [{ label: 'Box of 4', price: 249, stock: 30 }, { label: 'Box of 6', price: 349, mrp: 380, stock: 30 }], short: 'Moist cupcakes topped with fudge frosting', best: true, tags: ['cupcake', 'chocolate'] },
    { name: 'Vanilla Rainbow Cupcakes', cat: 'Cupcakes & Pastries', svg: art.cupcake({ bg: '#E3F2FD', wrapper: '#F48FB1', frosting: '#FFFFFF', topping: '#4FC3F7' }), variants: [{ label: 'Box of 4', price: 229, stock: 30 }, { label: 'Box of 6', price: 329, stock: 30 }], short: 'Soft vanilla cupcakes with buttercream swirl', feat: true, tags: ['kids', 'party'] },
    { name: 'Choco Chip Cookies', cat: 'Cookies & Biscuits', svg: art.cookie({}), variants: packs(180), short: 'Crisp outside, chewy inside, loaded with chocolate chips', best: true, feat: true, tags: ['cookies', 'gift'] },
    { name: 'Atta Jeera Biscuits', cat: 'Cookies & Biscuits', svg: art.cookie({ bg: '#F1F8E9', dough: '#C9A36B', chip: '#7A5A2E' }), variants: packs(140), short: 'Wholewheat tea-time biscuits with roasted cumin', best: true, tags: ['tea time', 'wholewheat'] },
    { name: 'Nankhatai', cat: 'Cookies & Biscuits', svg: art.cookie({ bg: '#FFF8E1', dough: '#F0D9A0', chip: '#7CB342' }), variants: packs(160), short: 'Melt-in-mouth desi ghee shortbread with cardamom', feat: true, tags: ['traditional', 'ghee'] },
    { name: 'Navratan Mixture', cat: 'Namkeen & Mixtures', svg: art.namkeen({}), variants: packs(120), short: 'Nine-ingredient crunchy mixture with nuts and raisins', best: true, feat: true, tags: ['namkeen', 'mixture'] },
    { name: 'Khatta Meetha Mixture', cat: 'Namkeen & Mixtures', svg: art.namkeen({ bg: '#FBE9E7', bowl: '#4A2C2A', a: '#FFB300', b: '#D84315', c: '#F4B400' }), variants: packs(110), short: 'Sweet, tangy and lightly spiced - everyone\'s favourite', tags: ['namkeen'] },
    { name: 'Masala Mathri', cat: 'Namkeen & Mixtures', svg: art.cookie({ bg: '#FBE9E7', dough: '#D7A75B', chip: '#3E2723' }), variants: packs(130), short: 'Flaky, peppery mathri fried in small batches', tags: ['tea time'] },
    { name: 'Milk Bread Loaf', cat: 'Breads & Buns', svg: art.bread({}), variants: [{ label: '400 g loaf', price: 60, stock: 40 }], short: 'Soft, pillowy loaf with no preservatives', feat: true, tags: ['bread', 'daily'] },
    { name: 'Garlic Butter Buns', cat: 'Breads & Buns', svg: art.bread({ bg: '#FFFDE7', crust: '#D9A066', light: '#FFF3C4' }), variants: [{ label: 'Pack of 4', price: 90, stock: 40 }], short: 'Golden buns brushed with garlic herb butter', tags: ['buns'] },
    { name: 'Birthday Candles (Pack of 12)', cat: 'Party Add-ons', svg: art.candles({}), variants: [{ label: 'Pack', price: 40, stock: 200 }], short: 'Colourful spiral candles', addon: true },
    { name: 'Happy Birthday Cake Topper', cat: 'Party Add-ons', svg: art.candles({ bg: '#FFF8E1', colors: ['#E9A23B', '#D6336C', '#E9A23B', '#D6336C'] }), variants: [{ label: 'Piece', price: 99, stock: 100 }], short: 'Golden glitter topper', addon: true },
  ];

  for (const p of products) {
    const slug = toSlug(p.name);
    await Product.create({
      name: p.name,
      slug,
      category: cats[p.cat]._id,
      shortDescription: p.short,
      description: `<p>${p.short}. Made by hand in small batches using quality ingredients - no shortcuts, no premixes.</p><p>Freshly prepared after you order.</p>`,
      images: [image(`product-${slug}`, p.svg)],
      variants: p.variants,
      dietary: p.dietary || 'eggless',
      ingredients: p.addon ? '' : 'Refined flour, butter, sugar, milk solids and natural flavours.',
      allergens: p.addon ? '' : 'Contains milk and gluten. May contain traces of nuts.',
      shelfLife: p.cat === 'Cakes' || p.cat === 'Cupcakes & Pastries' ? '2 days refrigerated' : p.addon ? '' : '20 days in an airtight jar',
      tags: p.tags || [],
      isBestseller: Boolean(p.best),
      isFeatured: Boolean(p.feat),
      isAddon: Boolean(p.addon),
      allowCakeMessage: Boolean(p.msg),
      ratingAvg: p.addon ? 0 : 4.5 + (slug.length % 5) / 10,
      ratingCount: p.addon ? 0 : 12 + slug.length,
    });
  }
}

async function seedCakeOptions() {
  const rows = [
    // type, name, priceType, price, extras
    ['shape', 'Round', 'fixed', 0, { code: 'round', tiers: 1 }],
    ['shape', 'Square', 'fixed', 50, { code: 'square', tiers: 1 }],
    ['shape', 'Heart', 'fixed', 100, { code: 'heart', tiers: 1 }],
    ['shape', 'Two Tier Round', 'fixed', 400, { code: 'round', tiers: 2, description: 'Best with 2 kg or more' }],
    ['size', 'Half kg', 'fixed', 0, { weightKg: 0.5, serves: '4-6 people' }],
    ['size', '1 kg', 'fixed', 0, { weightKg: 1, serves: '8-10 people' }],
    ['size', '1.5 kg', 'fixed', 0, { weightKg: 1.5, serves: '12-15 people' }],
    ['size', '2 kg', 'fixed', 0, { weightKg: 2, serves: '18-20 people' }],
    ['size', '3 kg', 'fixed', 0, { weightKg: 3, serves: '25-30 people' }],
    ['flavour', 'Vanilla', 'perKg', 700, { colorHex: '#F3D7A6' }],
    ['flavour', 'Chocolate', 'perKg', 800, { colorHex: '#5A3323' }],
    ['flavour', 'Red Velvet', 'perKg', 950, { colorHex: '#A61E3A' }],
    ['flavour', 'Butterscotch', 'perKg', 800, { colorHex: '#D9A066' }],
    ['flavour', 'Coffee Mocha', 'perKg', 900, { colorHex: '#7A5038' }],
    ['filling', 'Fresh Cream', 'perKg', 0, { colorHex: '#FFF8F1' }],
    ['filling', 'Chocolate Ganache', 'perKg', 120, { colorHex: '#3B2220' }],
    ['filling', 'Strawberry Compote', 'perKg', 150, { colorHex: '#E0526E' }],
    ['filling', 'Blueberry', 'perKg', 180, { colorHex: '#4E3D8F' }],
    ['frosting', 'Whipped Cream', 'perKg', 0, { description: 'Light and soft' }],
    ['frosting', 'Buttercream', 'perKg', 150, { description: 'Smooth, holds sharp designs' }],
    ['frosting', 'Chocolate Ganache', 'perKg', 200, { description: 'Glossy and rich', colorHex: '#3B2220' }],
    ['frosting', 'Fondant', 'perKg', 400, { description: 'For detailed theme cakes' }],
    ['colour', 'Classic White', 'fixed', 0, { colorHex: '#FFFDF8' }],
    ['colour', 'Blush Pink', 'fixed', 0, { colorHex: '#F8BBD0' }],
    ['colour', 'Sky Blue', 'fixed', 0, { colorHex: '#B3E0F7' }],
    ['colour', 'Lavender', 'fixed', 0, { colorHex: '#D7C4F0' }],
    ['colour', 'Mint Green', 'fixed', 0, { colorHex: '#BDE7CF' }],
    ['colour', 'Sunshine Yellow', 'fixed', 0, { colorHex: '#FFE48A' }],
    ['colour', 'Chocolate Brown', 'fixed', 0, { colorHex: '#5A3323' }],
    ['topping', 'Cherries', 'fixed', 60, { code: 'cherries' }],
    ['topping', 'Fresh Strawberries', 'fixed', 120, { code: 'strawberries' }],
    ['topping', 'Rainbow Sprinkles', 'fixed', 40, { code: 'sprinkles' }],
    ['topping', 'Choco Chips', 'fixed', 50, { code: 'chocochips' }],
    ['topping', 'Chocolate Drip', 'fixed', 100, { code: 'drip' }],
    ['topping', 'Sugar Flowers', 'fixed', 150, { code: 'flowers' }],
    ['topping', 'Macarons', 'fixed', 200, { code: 'macarons' }],
    ['topping', 'Birthday Candles', 'fixed', 30, { code: 'candles' }],
  ];
  await CakeOption.insertMany(rows.map(([type, name, priceType, price, extra], i) => ({ type, name, priceType, price, sortOrder: i, ...extra })));
}

async function seedContent() {
  await Pincode.insertMany([
    { pincode: '110001', area: 'Sample Area 1', deliveryCharge: 40, minOrder: 199, freeDeliveryAbove: 799 },
    { pincode: '110002', area: 'Sample Area 2', deliveryCharge: 60, minOrder: 299, freeDeliveryAbove: 999 },
    { pincode: '110003', area: 'Sample Area 3', deliveryCharge: 0, minOrder: 199 },
  ]);

  await Coupon.create({ code: 'WELCOME10', description: '10% off on your first order', type: 'percent', value: 10, minOrder: 299, maxDiscount: 150 });

  await Testimonial.insertMany([
    { name: 'Priya S.', location: 'Birthday order', rating: 5, message: 'Designed my daughter\'s cake on the website and it arrived exactly like the preview. Soft, fresh and not too sweet!' },
    { name: 'Rahul M.', location: 'Regular customer', rating: 5, message: 'Their atta jeera biscuits and navratan mixture are a weekly order at our home. You can taste that it is handmade.' },
    { name: 'Anjali K.', location: 'Anniversary', rating: 5, message: 'Ordered an urgent red velvet cake at 3 pm and it was at my door by 6. Lifesavers!' },
    { name: 'Vikram T.', location: 'Office party', rating: 4, message: 'Great packaging, on-time delivery and the chocolate truffle cake was a hit with the whole team.' },
  ]);

  const cover1 = image('blog-cake-care', art.cake({ bg: '#E8F5E9', sponge: '#F3D7A6', frosting: '#FFFFFF', topping: '#D6336C' }));
  const cover2 = image('blog-handmade', art.cookie({ bg: '#FFF3E0' }));
  const cover3 = image('blog-custom', art.cake({ bg: '#EDE7F6', sponge: '#A61E3A', frosting: '#D7C4F0', topping: '#5E4B9A' }));
  await Blog.insertMany([
    { title: 'How to store your cake so it stays fresh', slug: 'how-to-store-your-cake', excerpt: 'A few simple habits keep a cream cake soft and tasty for two full days.', coverImage: cover1, tags: ['tips'], content: '<p>Fresh cream cakes love the cold. Keep the cake in its box and place it in the refrigerator as soon as it arrives.</p><h2>Before serving</h2><p>Take it out 15 minutes before cutting so the sponge softens and the flavours open up.</p><h2>Leftovers</h2><p>Cover the cut side with butter paper and store in an airtight container. Best enjoyed within 2 days.</p>' },
    { title: 'Why handmade biscuits taste different', slug: 'why-handmade-biscuits-taste-different', excerpt: 'Small batches, real butter and patience - the three things factories cannot copy.', coverImage: cover2, tags: ['handmade'], content: '<p>Every batch of our biscuits is mixed, rolled and cut by hand. That means slightly uneven shapes - and a much better crunch.</p><p>We use real butter and desi ghee, never hydrogenated fat, and we bake slowly at a lower temperature so the flavour develops fully.</p>' },
    { title: '5 ideas for designing your own cake', slug: 'ideas-for-designing-your-own-cake', excerpt: 'Not sure where to start with the cake builder? Try one of these combinations.', coverImage: cover3, tags: ['custom cake'], content: '<p>Our <strong>Build Your Own Cake</strong> tool lets you choose everything from the sponge to the toppings. Here are some combinations customers love:</p><ol><li>Chocolate sponge + ganache + chocolate drip</li><li>Red velvet + blush pink buttercream + sugar flowers</li><li>Vanilla + strawberry compote + fresh strawberries</li><li>Butterscotch + whipped cream + choco chips</li><li>Coffee mocha + lavender buttercream + macarons</li></ol>' },
  ]);

  await Page.insertMany([
    { title: 'About Us', slug: 'about-us', content: '<p>We are a family-run bakery. Everything you see here - cakes, cookies, namkeen and breads - is made by hand in small batches in our own kitchen.</p><p>Edit this page from Admin &gt; Content &gt; Pages.</p>' },
    { title: 'Terms & Conditions', slug: 'terms-and-conditions', content: '<p>Add your terms and conditions here from Admin &gt; Content &gt; Pages.</p>' },
    { title: 'Privacy Policy', slug: 'privacy-policy', content: '<p>Add your privacy policy here from Admin &gt; Content &gt; Pages.</p>' },
    { title: 'Refund & Cancellation', slug: 'refund-and-cancellation', content: '<p>Add your refund and cancellation policy here from Admin &gt; Content &gt; Pages.</p>' },
  ]);

  const hero1 = image('hero-1', art.cake({ bg: '#FBD3DF', sponge: '#6B3A2A', frosting: '#FFF8F1', filling: '#F8BBD0', topping: '#D6336C' }));
  const hero2 = image('hero-2', art.namkeen({ bg: '#FFE9B8' }));
  const story = image('story', art.bread({ bg: '#F6E3C9' }));

  const sections = [
    { type: 'hero', name: 'Hero slider', data: { slides: [
      { eyebrow: '100% handmade', title: 'Baked fresh, made with love', subtitle: 'Cakes, cookies, namkeen and breads - handcrafted in small batches and delivered to your door.', buttonText: 'Order Now', buttonLink: '/products', secondaryText: 'Build Your Own Cake', secondaryLink: '/build-your-cake', image: hero1 },
      { eyebrow: 'Tea-time favourites', title: 'Crunchy biscuits & mixtures', subtitle: 'Traditional recipes, real butter and pure oil. Taste the difference of handmade.', buttonText: 'Shop Snacks', buttonLink: '/products?category=namkeen-and-mixtures', image: hero2 },
    ] } },
    { type: 'features', name: 'Why choose us', title: 'Why people love us', data: { items: [
      { icon: 'chef-hat', title: '100% Handmade', text: 'Small batches, never factory made' },
      { icon: 'leaf', title: 'Fresh Ingredients', text: 'No premixes or preservatives' },
      { icon: 'truck', title: 'On-time Delivery', text: 'Pick the slot that suits you' },
      { icon: 'sparkles', title: 'Custom Designs', text: 'Design your own dream cake' },
    ] } },
    { type: 'categories', name: 'Category grid', title: 'Shop by category', subtitle: 'Something for every craving' },
    { type: 'products', name: 'Bestsellers', title: 'Our bestsellers', subtitle: 'The ones that sell out first', data: { source: 'bestseller', limit: 8, viewAllLink: '/products' } },
    { type: 'builder_cta', name: 'Build your cake banner', title: 'Build your own cake', subtitle: 'Choose the shape, flavour, cream, colour and toppings - watch your cake come alive and see the price instantly.', data: { buttonText: 'Start Designing', points: ['Pick your flavour', 'Choose shape & size', 'Add toppings & message'] } },
    { type: 'products', name: 'Featured products', title: 'Fresh from the oven', subtitle: 'Handpicked for you this week', data: { source: 'featured', limit: 8, viewAllLink: '/products' } },
    { type: 'offer_banner', name: 'Welcome offer', title: 'Get 10% off your first order', subtitle: 'Use the code at checkout. Valid on orders above Rs. 299.', data: { couponCode: 'WELCOME10', buttonText: 'Shop Now', buttonLink: '/products' } },
    { type: 'story', name: 'Our story', title: 'A small kitchen with a big heart', subtitle: 'Our story', data: { content: 'It started with one oven and a family recipe for nankhatai. Today we bake hundreds of cakes and thousands of biscuits every month - but every single one is still made by hand, the slow way.', image: story, stats: [{ value: '10+', label: 'Years of baking' }, { value: '50+', label: 'Handmade products' }, { value: '5,000+', label: 'Happy customers' }] } },
    { type: 'testimonials', name: 'Testimonials', title: 'What our customers say', subtitle: 'Real words from real people', data: { limit: 6 } },
    { type: 'blogs', name: 'Latest blogs', title: 'From our kitchen', subtitle: 'Tips, stories and ideas', data: { limit: 3 } },
  ];
  await HomeSection.insertMany(sections.map((s, i) => ({ ...s, sortOrder: i + 1 })));
}

/** First run: create the admin user, notification templates and sample content. */
async function seedIfEmpty() {
  await seedAdmin();
  await notify.seedTemplates();
  if (await Category.exists({})) return;
  console.log('[seed] empty database - adding sample content');
  await seedCatalogue();
  await seedCakeOptions();
  await seedContent();
  console.log('[seed] done');
}

module.exports = { seedIfEmpty };

// `npm run seed` (add --fresh to wipe catalogue/content first; admins, orders and settings are kept)
if (require.main === module) {
  const { connectDB, disconnectDB } = require('../config/db');
  (async () => {
    await connectDB();
    if (process.argv.includes('--fresh')) {
      for (const Model of [Category, Product, CakeOption, Pincode, Testimonial, Blog, Page, HomeSection, Coupon]) await Model.deleteMany({});
      console.log('[seed] catalogue and content cleared');
    }
    await seedIfEmpty();
    await disconnectDB();
    process.exit(0);
  })().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
