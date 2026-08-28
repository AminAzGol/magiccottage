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
