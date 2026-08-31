export const ORDER_STATUSES = [
  "PENDING_REVIEW",
  "CONFIRMED",
  "AWAITING_PAYMENT",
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

export const PRODUCT_KINDS = ["UNIQUE", "STANDARD", "VARIANT"] as const;
export type ProductKind = (typeof PRODUCT_KINDS)[number];

export const PRODUCT_KIND_LABELS: Record<ProductKind, string> = {
  UNIQUE: "تک‌موجودی",
  STANDARD: "موجودی‌دار",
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

export const LISTING_TYPES = ["product", "collection", "shelf"] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  product: "کالا",
  collection: "مجموعه",
  shelf: "قفسه",
};
