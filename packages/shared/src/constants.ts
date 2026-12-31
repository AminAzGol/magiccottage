export const ORDER_STATUSES = [
  "AWAITING_PAYMENT",
  "PENDING_REVIEW",
  "CONFIRMED",
  "CRAFTING",
  "PACKING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_REVIEW: "در انتظار تأیید",
  CONFIRMED: "تأیید شده",
  AWAITING_PAYMENT: "در انتظار پرداخت",
  CRAFTING: "در حال ساخت",
  PACKING: "در حال بسته‌بندی",
  SHIPPED: "ارسال شده",
  DELIVERED: "تحویل داده شده",
  CANCELLED: "لغو شده",
};

/** Site setting holding how many days crafting a sold-out item takes before it can ship. */
export const CRAFTING_DAYS_SETTING = "crafting.days";
export const DEFAULT_CRAFTING_DAYS = 30;
export const MAX_CRAFTING_DAYS = 180;

export const PRODUCT_SORTS = ["newest", "price-asc", "price-desc", "name"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const SHELF_KINDS = ["PRODUCT_TYPE", "SUBCATEGORY", "LEGACY_THEME"] as const;
export type ShelfKind = (typeof SHELF_KINDS)[number];

export const SHELF_KIND_LABELS: Record<ShelfKind, string> = {
  PRODUCT_TYPE: "نوع محصول",
  SUBCATEGORY: "زیردسته",
  LEGACY_THEME: "قفسهٔ قدیمی",
};

export const THEME_KINDS = ["FANDOM", "OCCASION", "PURPOSE", "STYLE"] as const;
export type ThemeKind = (typeof THEME_KINDS)[number];

export const THEME_KIND_LABELS: Record<ThemeKind, string> = {
  FANDOM: "فرنچایز",
  OCCASION: "مناسبت",
  PURPOSE: "کاربرد",
  STYLE: "سبک",
};

/** Themes that also open a mug listing at `/shop/mugs/{themeSlug}`. */
export const MUG_THEME_SLUGS = [
  "harry-potter",
  "halloween-gothic",
  "anime-ghibli",
  "cottagecore-nature",
  "movies-games",
  "christmas",
] as const;
export type MugThemeSlug = (typeof MUG_THEME_SLUGS)[number];

/** Old mug subcategory slugs that now share the theme slug. */
export const LEGACY_MUG_THEME_SLUGS: Record<string, MugThemeSlug> = {
  halloween: "halloween-gothic",
  anime: "anime-ghibli",
  "fantasy-nature": "cottagecore-nature",
};

export function isMugThemeSlug(slug: string): slug is MugThemeSlug {
  return (MUG_THEME_SLUGS as readonly string[]).includes(slug);
}

export function canonicalMugThemeSlug(slug: string): MugThemeSlug | null {
  if (isMugThemeSlug(slug)) return slug;
  return LEGACY_MUG_THEME_SLUGS[slug] ?? null;
}

export const CRAFT_STYLES = ["SCULPTED", "HAND_PAINTED"] as const;
export type CraftStyle = (typeof CRAFT_STYLES)[number];

export const CRAFT_STYLE_LABELS: Record<CraftStyle, string> = {
  SCULPTED: "برجسته / حجمی",
  HAND_PAINTED: "نقاشی دست",
};

export const CRAFT_QUERY_VALUES = ["sculpted", "hand-painted"] as const;
export type CraftQuery = (typeof CRAFT_QUERY_VALUES)[number];

export const PRODUCT_KINDS = ["UNIQUE", "STANDARD", "VARIANT"] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];

export const PRODUCT_KIND_LABELS: Record<ProductKind, string> = {
  UNIQUE: "تک‌موجودی",
  STANDARD: "موجودی‌دار",
  VARIANT: "چندگونه",
};

export const PRODUCT_INVENTORY_LABELS: Record<ProductKind, string> = {
  UNIQUE: "کالای تکی",
  STANDARD: "چندتایی",
  VARIANT: "چندگونه",
};

export const CART_LINE_KINDS = ["UNIQUE", "STANDARD", "VARIANT", "COLLECTION"] as const;
export type CartLineKind = (typeof CART_LINE_KINDS)[number];

export const MEDIA_KINDS = ["IMAGE", "VIDEO"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

export const MEDIA_KIND_LABELS: Record<MediaKind, string> = {
  IMAGE: "تصویر",
  VIDEO: "ویدیو",
};

export const LISTING_TYPES = ["product", "collection", "shelf", "article"] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  product: "کالا",
  collection: "مجموعه",
  shelf: "قفسه",
  article: "مقاله",
};

export const ARTICLE_SECTION_LAYOUTS = ["SINGLE", "SPLIT"] as const;
export type ArticleSectionLayout = (typeof ARTICLE_SECTION_LAYOUTS)[number];

export const ARTICLE_SECTION_LAYOUT_LABELS: Record<ArticleSectionLayout, string> = {
  SINGLE: "متن یک‌ستونه",
  SPLIT: "تصویر + متن",
};

export const ARTICLE_MEDIA_SIDES = ["START", "END"] as const;
export type ArticleMediaSide = (typeof ARTICLE_MEDIA_SIDES)[number];

export const ARTICLE_MEDIA_SIDE_LABELS: Record<ArticleMediaSide, string> = {
  START: "سمت شروع",
  END: "سمت پایان",
};

export const ARTICLE_MEDIA_SHARES = [20, 30, 40, 50, 60] as const;
export type ArticleMediaShare = (typeof ARTICLE_MEDIA_SHARES)[number];

export const SMS_AUDIT_STATUSES = ["PENDING", "SENT", "FAILED"] as const;
export type SmsAuditStatus = (typeof SMS_AUDIT_STATUSES)[number];

export const SMS_AUDIT_STATUS_LABELS: Record<SmsAuditStatus, string> = {
  PENDING: "در انتظار",
  SENT: "ارسال‌شده",
  FAILED: "ناموفق",
};

export const PAYMENT_AUDIT_STATUSES = ["PENDING", "REQUESTED", "PAID", "FAILED", "CANCELLED"] as const;
export type PaymentAuditStatus = (typeof PAYMENT_AUDIT_STATUSES)[number];

export const PAYMENT_AUDIT_STATUS_LABELS: Record<PaymentAuditStatus, string> = {
  PENDING: "در انتظار پاسخ درگاه",
  REQUESTED: "منتقل‌شده به درگاه",
  PAID: "پرداخت‌شده",
  FAILED: "ناموفق",
  CANCELLED: "لغو یا ناتمام",
};

export const SHOPPER_PAYMENT_RETRY = "پرداخت الان ممکن نشد. لطفاً چند دقیقه دیگر دوباره تلاش کنید.";

export const PAYMENT_METHODS = ["zibal", "torobpay"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  zibal: "درگاه بانکی (زیبال)",
  torobpay: "پرداخت اقساطی ترب‌پی",
};

export const PAYMENT_PROVIDER_LABELS: Record<string, string> = {
  zibal: "زیبال",
  torobpay: "ترب‌پی",
};

export const ADMIN_NOTIFICATION_KINDS = ["ORDER_DIGEST"] as const;
export type AdminNotificationKind = (typeof ADMIN_NOTIFICATION_KINDS)[number];

export const ADMIN_NOTIFICATION_KIND_LABELS: Record<AdminNotificationKind, string> = {
  ORDER_DIGEST: "خلاصه سفارش‌ها",
};

export const ADMIN_NOTIFICATION_MAX_PHONES = 4;
