/** Shapes of the data returned by the backend API (see /api/docs on the backend). */

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

// ---- Settings ---------------------------------------------------------------
export interface Slot {
  label: string;
  start: string;
  extraCharge: number;
  isActive: boolean;
}

/** SEO details an item can carry (Admin > ... > SEO section). All optional. */
export interface Seo {
  title?: string;
  description?: string;
  keywords?: string[];
  ogImage?: string;
  canonical?: string;
  noindex?: boolean;
  /** Extra JSON-LD, already validated by the admin panel. */
  schema?: string;
}

export interface SiteSettings {
  general: {
    siteName: string;
    tagline: string;
    logo: string;
    favicon: string;
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
    openingHours: string;
    mapEmbedUrl: string;
    fssai: string;
    gstin: string;
    footerText: string;
    social: { instagram: string; facebook: string; youtube: string };
  };
  theme: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    announcement: string;
    announcementEnabled: boolean;
  };
  seo: {
    metaTitle: string;
    metaDescription: string;
    ogImage: string;
    keywords?: string[];
    businessType?: string;
    priceRange?: string;
    /** Extra JSON-LD for the home page, already validated by the admin panel. */
    homeSchema?: string;
    googleVerification?: string;
    bingVerification?: string;
  };
  order: {
    shopOpen: boolean;
    closedMessage: string;
    leadTimeHours: number;
    pickupEnabled: boolean;
    pickupAddress: string;
    taxPercent: number;
    cancellationPolicy: string;
    terms: string;
    slots: Slot[];
  };
  urgent: {
    enabled: boolean;
    chargeType: "fixed" | "percent";
    chargeValue: number;
    minHours: number;
    windowStart: string;
    windowEnd: string;
    allowCustomCake: boolean;
    terms: string;
  };
  builder: {
    enabled: boolean;
    designFee: number;
    referenceImageFee: number;
    leadTimeHours: number;
    requireApprovalWithReference: boolean;
    maxMessageLength: number;
    terms: string;
  };
  payment: {
    razorpayEnabled: boolean;
    codEnabled: boolean;
    codMaxAmount: number;
    /** Customer may pay an advance online and the rest on delivery / pickup. */
    partialEnabled: boolean;
    partialPercent: number;
    /** Advance option only from this order value (0 = every order). */
    partialMinOrder: number;
  };
  footerPages: { title: string; slug: string }[];
}

// ---- Catalogue --------------------------------------------------------------
export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  /** False for categories that are not part of the normal shop (e.g. checkout add-ons). */
  showOnHome?: boolean;
  seo?: Seo;
}

export interface Variant {
  _id: string;
  label: string;
  price: number;
  mrp?: number;
  stock: number;
  sku?: string;
}

export interface Product {
  _id: string;
  name: string;
  slug: string;
  category: Pick<Category, "_id" | "name" | "slug">;
  shortDescription?: string;
  description?: string;
  images: string[];
  variants: Variant[];
  dietary: "eggless" | "egg";
  ingredients?: string;
  allergens?: string;
  shelfLife?: string;
  tags?: string[];
  isFeatured: boolean;
  isBestseller: boolean;
  isAddon: boolean;
  allowCakeMessage: boolean;
  ratingAvg: number;
  ratingCount: number;
  minPrice: number;
  inStock: boolean;
  seo?: Seo;
}

export interface Review {
  _id: string;
  name: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

export interface ProductDetail {
  product: Product;
  related: Product[];
  reviews: Review[];
}

export interface ProductFilters {
  category?: string;
  search?: string;
  dietary?: "eggless";
  sort?: "popular" | "newest" | "price_asc" | "price_desc";
  page?: number;
  limit?: number;
  addon?: boolean;
}

export interface PincodeCheck {
  serviceable: boolean;
  pincode?: string;
  area?: string;
  deliveryCharge?: number;
  minOrder?: number;
  freeDeliveryAbove?: number;
  allowUrgent?: boolean;
  pickupEnabled: boolean;
  pickupAddress?: string;
  message: string;
}

// ---- Content ----------------------------------------------------------------
export interface Testimonial {
  _id: string;
  name: string;
  location?: string;
  message: string;
  rating: number;
  avatar?: string;
}

export interface BlogPost {
  _id: string;
  title: string;
  slug: string;
  excerpt?: string;
  content?: string;
  coverImage?: string;
  author: string;
  tags?: string[];
  publishedAt: string;
  updatedAt?: string;
  seo?: Seo;
}

/** What sitemap.xml lists (GET /sitemap). */
export interface SitemapData {
  products: { slug: string; images?: string[]; updatedAt?: string }[];
  categories: { slug: string; image?: string; updatedAt?: string }[];
  blogs: { slug: string; coverImage?: string; publishedAt?: string; updatedAt?: string }[];
  pages: { slug: string; updatedAt?: string }[];
}

export interface StaticPage {
  title: string;
  slug: string;
  content: string;
  seo?: Seo;
}

export type HomeSectionType =
  | "hero"
  | "categories"
  | "products"
  | "builder_cta"
  | "offer_banner"
  | "story"
  | "features"
  | "testimonials"
  | "blogs"
  | "gallery"
  | "custom_html";

export interface HeroSlide {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  image?: string;
  buttonText?: string;
  buttonLink?: string;
  secondaryText?: string;
  secondaryLink?: string;
}

export interface HomeSection {
  _id: string;
  type: HomeSectionType;
  title?: string;
  subtitle?: string;
  // Type-specific content edited in Admin > Landing Page.
  data: {
    slides?: HeroSlide[];
    viewAllLink?: string;
    buttonText?: string;
    buttonLink?: string;
    points?: string[];
    image?: string;
    couponCode?: string;
    content?: string;
    stats?: { value: string; label: string }[];
    items?: { icon?: string; title?: string; text?: string }[];
    images?: string[];
    instagramUrl?: string;
    html?: string;
  };
  /** Filled by the API for list sections (products, categories, testimonials, blogs). */
  items?: unknown[];
}

// ---- Cake builder -----------------------------------------------------------
export type CakeOptionType = "shape" | "size" | "flavour" | "filling" | "frosting" | "colour" | "topping";

export interface CakeOption {
  _id: string;
  type: CakeOptionType;
  name: string;
  code?: string;
  description?: string;
  priceType: "fixed" | "perKg";
  price: number;
  weightKg?: number;
  serves?: string;
  tiers?: number;
  colorHex?: string;
  image?: string;
}

export interface BuilderData {
  config: SiteSettings["builder"];
  options: Record<CakeOptionType, CakeOption[]>;
}

/** Option ids chosen in the builder - exactly what the API expects. */
export interface CakeSelections {
  shape?: string;
  size?: string;
  flavour?: string;
  filling?: string | null;
  frosting?: string | null;
  colour?: string | null;
  toppings: string[];
}

export interface CakePrice {
  weightKg: number;
  lines: { type: CakeOptionType; name: string; code?: string; colorHex?: string; amount: number }[];
  designFee: number;
  referenceFee: number;
  total: number;
}

/** What the SVG preview needs to draw a cake. */
export interface CakeLook {
  shape: string;
  tiers: number;
  outside: string;
  sponge: string;
  filling: string;
  toppings: string[];
  message?: string;
  /** Used by the 3D preview: cake size and how shiny the frosting is. */
  weightKg?: number;
  finish?: "matte" | "smooth" | "glossy";
}

// ---- Cart & orders ----------------------------------------------------------
export interface CartProductItem {
  key: string;
  type: "product";
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantLabel: string;
  image?: string;
  price: number;
  qty: number;
  allowCakeMessage: boolean;
  cakeMessage?: string;
}

export interface CartCustomItem {
  key: string;
  type: "custom";
  name: string;
  variantLabel: string;
  price: number;
  qty: number;
  selections: CakeSelections;
  summary: { type: string; name: string }[];
  look: CakeLook;
  cakeMessage?: string;
  notes?: string;
  referenceImage?: string;
}

export type CartItem = CartProductItem | CartCustomItem;

export interface Charges {
  subtotal: number;
  delivery: number;
  slot: number;
  urgent: number;
  discount: number;
  tax: number;
  adjustment: number;
  total: number;
}

export interface CartPayload {
  items: unknown[];
  fulfilment: "delivery" | "pickup";
  pincode?: string;
  slot?: { date: string; label: string };
  isUrgent?: boolean;
  couponCode?: string;
}

export interface Quote {
  charges: Charges;
  isUrgent: boolean;
  couponCode?: string;
  couponError?: string;
  needsApproval: boolean;
  issues: string[];
}

export interface CheckoutPayload extends CartPayload {
  customer: { name: string; phone: string; email?: string };
  address?: { line1: string; line2?: string; landmark?: string; city?: string };
  paymentMethod: "razorpay" | "cod";
  /** "partial" = pay the advance online now, the rest on delivery / pickup. */
  paymentPlan?: "full" | "partial";
  customerNote?: string;
  termsAccepted: boolean;
}

export type OrderStatus =
  | "pending_approval"
  | "pending_payment"
  | "placed"
  | "confirmed"
  | "baking"
  | "ready"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "rejected";

export interface OrderItem {
  type: "product" | "custom";
  name: string;
  variantLabel?: string;
  image?: string;
  price: number;
  qty: number;
  cakeMessage?: string;
  custom?: { weightKg: number; selections: { type: string; name: string; colorHex?: string; amount: number }[]; referenceImage?: string; notes?: string };
}

export interface Order {
  _id: string;
  orderNo: string;
  accessToken?: string;
  status: OrderStatus;
  statusLabel: string;
  fulfilment: "delivery" | "pickup";
  isUrgent: boolean;
  customer: { name: string; phone: string; email?: string };
  address?: { line1?: string; line2?: string; landmark?: string; city?: string; pincode?: string };
  slot: { date: string; label: string };
  items: OrderItem[];
  charges: Charges;
  couponCode?: string;
  payment: {
    method: "razorpay" | "cod";
    plan?: "full" | "partial";
    status: "pending" | "partially_paid" | "paid" | "failed" | "refund_pending" | "refunded";
    advancePercent?: number;
    advanceAmount?: number;
    amountPaid?: number;
    /** What is still to be paid (0 once fully paid). */
    balanceDue?: number;
  };
  statusHistory: { status: OrderStatus; note?: string; at: string }[];
  createdAt: string;
}

export interface TrackResult {
  orderNo: string;
  status: OrderStatus;
  statusLabel: string;
  fulfilment: "delivery" | "pickup";
  slot: { date: string; label: string };
  isUrgent: boolean;
  total: number;
  paymentStatus: string;
  items: { name: string; variantLabel?: string; qty: number }[];
  history: { status: OrderStatus; label: string; at: string }[];
}

export interface RazorpayStart {
  razorpayOrderId: string;
  amount: number;
  currency: string;
  keyId: string;
  purpose?: "full" | "advance" | "balance";
}

// ---- Account ----------------------------------------------------------------
export interface Address {
  _id?: string;
  label?: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city?: string;
  pincode: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  addresses: Address[];
}

export interface AuthResult {
  token: string;
  user: User;
}

export interface UserNotification {
  _id: string;
  title: string;
  message?: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}
