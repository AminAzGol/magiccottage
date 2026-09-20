export const ORDER_STATUSES = [
  "AWAITING_PAYMENT",
  "PENDING_REVIEW",
  "CONFIRMED",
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
  PACKING: "در حال بسته‌بندی",
  SHIPPED: "ارسال شده",
  DELIVERED: "تحویل داده شده",
  CANCELLED: "لغو شده",
};

export const PRODUCT_SORTS = ["newest", "price-asc", "price-desc", "name"] as const;
export type ProductSort = (typeof PRODUCT_SORTS)[number];

export const PRODUCT_STATUSES = ["DRAFT", "ACTIVE", "INACTIVE"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  DRAFT: "پیش‌نویس",
  ACTIVE: "فعال",
  INACTIVE: "غیرفعال",
};

export const ADMIN_PRODUCT_SORTS = ["newest", "oldest", "best-selling", "most-expensive"] as const;
export type AdminProductSort = (typeof ADMIN_PRODUCT_SORTS)[number];

export const ADMIN_PRODUCT_STOCK_FILTERS = ["all", "in", "low", "out"] as const;
export type AdminProductStockFilter = (typeof ADMIN_PRODUCT_STOCK_FILTERS)[number];

export const CART_LINE_KINDS = ["PRODUCT", "COLLECTION"] as const;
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

export const ADMIN_NOTIFICATION_KINDS = ["ORDER_DIGEST"] as const;
export type AdminNotificationKind = (typeof ADMIN_NOTIFICATION_KINDS)[number];

export const ADMIN_NOTIFICATION_KIND_LABELS: Record<AdminNotificationKind, string> = {
  ORDER_DIGEST: "خلاصه سفارش‌ها",
};

export const ADMIN_NOTIFICATION_MAX_PHONES = 4;
