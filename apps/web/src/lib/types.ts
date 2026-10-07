import type { ProductKind } from "@magic-cottage/shared";
import type { MediaItem } from "./media";

export type PromoBadge = {
  title: string;
  percent?: number | null;
  amountToman?: number | null;
};

export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  origin: string;
  property: string;
  weightGram: number;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  kind: ProductKind;
  discountPercent: number | null;
  uniqueAvailable: boolean;
  isFeatured: boolean;
  isActive?: boolean;
  priceToman: number;
  compareAtToman: number | null;
  promotion: PromoBadge | null;
  stock: number;
  soldOut: boolean;
  shelf: { id: string; slug: string; name: string } | null;
  collection: { id: string; slug: string; name: string } | null;
  shelves?: { id: string; slug: string; name: string }[];
  collections?: { id: string; slug: string; name: string }[];
  media?: MediaItem[];
  images: MediaItem[];
  imageUrl?: string | null;
  tags: { id: string; slug: string; name: string }[];
  options: { id: string; name: string; values: { id: string; label: string }[] }[];
  skus: { id: string; stock: number; isDefault: boolean; label: string | null; optionValueIds: string[]; imageUrl?: string | null }[];
  pieces: {
    id: string;
    name: string;
    attributes: unknown;
    media?: MediaItem | null;
    imageUrl: string | null;
    isAvailable: boolean;
    sortOrder: number;
  }[];
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
  media?: MediaItem[];
  imageUrl?: string | null;
  _count?: { products: number; collections?: number };
};

export type CollectionCard = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  media?: MediaItem[];
  imageUrl: string | null;
  discountPercent: number | null;
  bundleAvailable?: boolean;
  shelf: { id: string; slug: string; name: string };
  _count?: { products: number };
};

export type CollectionDetail = CollectionCard & {
  products: ProductCard[];
  bundleAvailable: boolean;
  bundleBaseToman: number;
  bundlePriceToman: number;
  bundleCompareAtToman: number | null;
  promotion: PromoBadge | null;
};

export type Tag = { id: string; slug: string; name: string };

export type ArticleSection = {
  id: string;
  layout: "SINGLE" | "SPLIT";
  markdown: string;
  media: MediaItem | null;
  mediaSide: "START" | "END";
  mediaShare: number;
};

export type ArticleCard = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string | null;
  isAbout?: boolean;
  cover?: MediaItem | null;
  media?: MediaItem[];
  imageUrl?: string | null;
};

export type ArticleDetail = ArticleCard & {
  library: MediaItem[];
  sections: ArticleSection[];
  relatedProducts: ProductCard[];
};

export type ShippingMethod = {
  id: string;
  name: string;
  priceToman: number;
  estimatedDays: number;
};

export type Order = {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  province: string;
  city: string;
  addressLine: string;
  postalCode: string;
  notes: string | null;
  shippingMethodId: string | null;
  shippingName: string;
  subtotalToman: number;
  discountToman?: number;
  discountCode?: string | null;
  shippingToman: number;
  totalToman: number;
  status: string;
  isCrafting?: boolean;
  craftingDays?: number | null;
  paidAt?: string | null;
  paymentRefNumber?: string | null;
  paymentUrl?: string;
  canPay?: boolean;
  createdAt: string;
  items: {
    id: string;
    productName: string;
    skuLabel?: string | null;
    pieceName?: string | null;
    productId?: string | null;
    skuId?: string | null;
    pieceId?: string | null;
    collectionId?: string | null;
    collection?: { id: string; name: string } | null;
    unitPriceToman: number;
    promotionToman?: number;
    lineTotalToman?: number;
    quantity: number;
    isCrafted?: boolean;
  }[];
};

export type DiscountCodeCheck = {
  code: string;
  discountToman: number;
  subtotalToman: number;
};

export type CustomerProfile = {
  id: string;
  phone: string;
  fullName: string;
  province: string;
  city: string;
  addressLine: string;
  postalCode: string;
};

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type SmsAudit = {
  id: string;
  idempotencyKey: string;
  receptor: string;
  message: string;
  sender: string | null;
  status: "PENDING" | "SENT" | "FAILED";
  retryCount: number;
  provider: string;
  providerMessageId: string | null;
  providerStatus: number | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PaymentAudit = {
  id: string;
  orderId: string;
  orderCode: string;
  phone: string;
  amountToman: number;
  status: "PENDING" | "REQUESTED" | "PAID" | "FAILED" | "CANCELLED";
  provider: string;
  trackId: string | null;
  refNumber: string | null;
  providerResult: number | null;
  providerStatus: number | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminNotificationPhone = { id: string; phone: string };

export type AdminNotification = {
  id: string;
  kind: "ORDER_DIGEST";
  intervalHours: number;
  isActive: boolean;
  lastRunAt: string | null;
  updatedAt: string;
  phones: AdminNotificationPhone[];
};
