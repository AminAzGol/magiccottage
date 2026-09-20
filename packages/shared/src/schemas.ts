import { z } from "zod";
import {
  ARTICLE_MEDIA_SIDES,
  ARTICLE_SECTION_LAYOUTS,
  ORDER_STATUSES,
  ADMIN_NOTIFICATION_KINDS,
  ADMIN_NOTIFICATION_MAX_PHONES,
  PAYMENT_AUDIT_STATUSES,
  ADMIN_PRODUCT_SORTS,
  ADMIN_PRODUCT_STOCK_FILTERS,
  PRODUCT_SORTS,
  PRODUCT_STATUSES,
  SMS_AUDIT_STATUSES,
} from "./constants";
import { normalizeIranianMobile, toLatinDigits } from "./format";

export const IRANIAN_PHONE_MESSAGE = "شماره موبایل را با ۰۹ یا +۹۸ وارد کنید";

export const iranianPhone = z
  .string()
  .trim()
  .transform((value) => normalizeIranianMobile(value) ?? "")
  .pipe(z.string().regex(/^09\d{9}$/, IRANIAN_PHONE_MESSAGE));

export const iranianPostalCode = z.preprocess(
  (value) => (value == null ? "" : String(value).trim()),
  z.string().refine((value) => value === "" || /^\d{10}$/.test(value), "کد پستی باید ۱۰ رقم باشد"),
);

export const createOrderItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("PRODUCT"),
    productId: z.string().uuid(),
    variantId: z.string().uuid().optional(),
    quantity: z.number().int().min(1).max(99).default(1),
    collectionId: z.string().uuid().optional(),
  }),
  z.object({
    kind: z.literal("COLLECTION"),
    collectionId: z.string().uuid(),
  }),
]);

export type CreateOrderItemInput = z.infer<typeof createOrderItemSchema>;

export const createOrderSchema = z.object({
  fullName: z.string().trim().min(2, "نام را وارد کنید").max(80),
  phone: iranianPhone,
  province: z.string().min(1, "استان را انتخاب کنید"),
  city: z.string().min(1, "شهر را انتخاب کنید"),
  addressLine: z.string().trim().min(8, "نشانی کامل را وارد کنید").max(400),
  postalCode: iranianPostalCode,
  notes: z.string().trim().max(500).optional(),
  shippingMethodId: z.string().uuid(),
  items: z.array(createOrderItemSchema).min(1, "سبد خرید خالی است"),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const replaceOrderItemsSchema = z.object({
  items: z.array(createOrderItemSchema).min(1, "سفارش نمی‌تواند خالی باشد"),
});

export type ReplaceOrderItemsInput = z.infer<typeof replaceOrderItemsSchema>;

export const orderLookupSchema = z.object({
  code: z.string().trim().min(3),
  phone: iranianPhone,
});

export const verifyPaymentSchema = z.object({
  trackId: z.string().trim().min(1, "شناسه پیگیری پرداخت نامعتبر است"),
  success: z.preprocess((value) => {
    if (value === undefined || value === null || value === "") return true;
    if (value === true || value === "true" || value === "1" || value === 1) return true;
    if (value === false || value === "false" || value === "0" || value === 0) return false;
    return value;
  }, z.boolean()),
});

export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;

export type OrderLookupInput = z.infer<typeof orderLookupSchema>;

export const requestOtpSchema = z.object({
  phone: iranianPhone,
});

export type RequestOtpInput = z.infer<typeof requestOtpSchema>;

export const verifyOtpSchema = z.object({
  phone: iranianPhone,
  code: z.preprocess(
    (value) => (typeof value === "string" ? toLatinDigits(value).replace(/\D/g, "").slice(0, 5) : value),
    z.string().regex(/^\d{5}$/, "کد ۵ رقمی را وارد کنید"),
  ),
});

export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

const optionalString = z.preprocess(
  (v) => (v === "" || v === undefined || v === null ? undefined : v),
  z.string().optional(),
);

const optionalInt = z.preprocess((v) => {
  if (v === "" || v === undefined || v === null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : v;
}, z.number().int().optional());

export const productQuerySchema = z.object({
  q: optionalString,
  category: optionalString,
  tag: optionalString,
  minPrice: optionalInt,
  maxPrice: optionalInt,
  sort: z.enum(PRODUCT_SORTS).default("newest"),
  page: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().min(1)).default(1),
  pageSize: z
    .preprocess((v) => (v === undefined ? 12 : Number(v)), z.number().int().min(1).max(48))
    .default(12),
  featured: z.preprocess((v) => {
    if (v === "true" || v === true) return true;
    if (v === "false" || v === false) return false;
    return undefined;
  }, z.boolean().optional()),
  ids: optionalString,
});

export type ProductQuery = z.infer<typeof productQuerySchema>;

export const smsAuditQuerySchema = z.object({
  status: z.enum(SMS_AUDIT_STATUSES).optional(),
  q: optionalString,
  page: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().min(1)).default(1),
  pageSize: z
    .preprocess((v) => (v === undefined ? 20 : Number(v)), z.number().int().min(1).max(50))
    .default(20),
});

export type SmsAuditQuery = z.infer<typeof smsAuditQuerySchema>;

export const paymentAuditQuerySchema = z.object({
  status: z.enum(PAYMENT_AUDIT_STATUSES).optional(),
  q: optionalString,
  page: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().min(1)).default(1),
  pageSize: z
    .preprocess((v) => (v === undefined ? 20 : Number(v)), z.number().int().min(1).max(50))
    .default(20),
});

export type PaymentAuditQuery = z.infer<typeof paymentAuditQuerySchema>;

export const adminLoginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

const slugField = z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/);

const mediaIdsField = z.array(z.string().uuid()).optional();

export const upsertCategorySchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(2000).optional(),
  sortOrder: z.number().int().min(0).default(0),
  mediaIds: mediaIdsField,
});

export type UpsertCategoryInput = z.infer<typeof upsertCategorySchema>;

export const upsertCollectionSchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(2000).optional(),
  discountPercent: z.number().int().min(0).max(90).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  shelfId: z.string().uuid(),
  productIds: z.array(z.string().uuid()).optional(),
  mediaIds: mediaIdsField,
});

export type UpsertCollectionInput = z.infer<typeof upsertCollectionSchema>;

export const upsertTagSchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1).max(80),
});

export type UpsertTagInput = z.infer<typeof upsertTagSchema>;

export const upsertShippingSchema = z.object({
  name: z.string().trim().min(1).max(80),
  priceToman: z.number().int().min(0),
  estimatedDays: z.number().int().min(1).max(30),
  isActive: z.boolean().default(true),
});

export type UpsertShippingInput = z.infer<typeof upsertShippingSchema>;

export const upsertPromotionSchema = z.object({
  title: z.string().trim().min(1).max(80),
  percent: z.number().int().min(1).max(90).nullable().optional(),
  amountToman: z.number().int().positive().nullable().optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean().default(true),
  shelfId: z.string().uuid().nullable().optional(),
  collectionId: z.string().uuid().nullable().optional(),
}).refine((v) => Boolean(v.percent) !== Boolean(v.amountToman), {
  message: "درصد یا مبلغ پروموشن را وارد کنید",
}).refine((v) => Boolean(v.shelfId) !== Boolean(v.collectionId), {
  message: "پروموشن باید روی قفسه یا مجموعه باشد",
});

export type UpsertPromotionInput = z.infer<typeof upsertPromotionSchema>;

export const upsertSiteSettingSchema = z.object({
  key: z.string().trim().min(1).max(80),
  value: z.string().trim().max(200),
});

export type UpsertSiteSettingInput = z.infer<typeof upsertSiteSettingSchema>;

const productVariantSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.string().trim().min(1).max(80),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .nullable()
    .optional(),
  skuCode: z.string().trim().max(40).nullable().optional(),
  stock: z.number().int().min(0),
  priceToman: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
  mediaId: z.string().uuid().nullable().optional(),
});

export const upsertProductSchema = z
  .object({
    slug: slugField,
    name: z.string().trim().min(1).max(120),
    subtitle: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(2000),
    origin: z.string().trim().min(1).max(80),
    property: z.string().trim().min(1).max(80),
    weightGram: z.number().int().positive(),
    priceToman: z.number().int().positive(),
    salePriceToman: z.number().int().min(0).nullable().optional(),
    status: z.enum(PRODUCT_STATUSES).default("DRAFT"),
    skuCode: z.string().trim().max(40).nullable().optional(),
    stock: z.number().int().min(0).default(0),
    lowStockThreshold: z.number().int().min(0).default(5),
    hasVariants: z.boolean().default(false),
    lengthCm: z.number().int().positive().nullable().optional(),
    widthCm: z.number().int().positive().nullable().optional(),
    heightCm: z.number().int().positive().nullable().optional(),
    isFeatured: z.boolean().default(false),
    shelfId: z.string().uuid(),
    collectionId: z.string().uuid().nullable().optional(),
    tagIds: z.array(z.string().uuid()).optional(),
    tagNames: z.array(z.string().trim().min(1).max(80)).optional(),
    variants: z.array(productVariantSchema).optional(),
    mediaIds: z.array(z.string().uuid()).max(5).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.hasVariants && (!value.variants || value.variants.length === 0)) {
      ctx.addIssue({ code: "custom", message: "حداقل یک تنوع برای محصول چندتنوعی لازم است", path: ["variants"] });
    }
    if (
      value.salePriceToman != null &&
      value.salePriceToman > 0 &&
      value.salePriceToman >= value.priceToman
    ) {
      ctx.addIssue({
        code: "custom",
        message: "قیمت با تخفیف باید کمتر از قیمت اصلی باشد",
        path: ["salePriceToman"],
      });
    }
  });

export type UpsertProductInput = z.infer<typeof upsertProductSchema>;

export const adminProductQuerySchema = z.object({
  q: optionalString,
  shelfId: optionalString,
  stock: z.enum(ADMIN_PRODUCT_STOCK_FILTERS).default("all"),
  status: z.enum(PRODUCT_STATUSES).optional(),
  sort: z.enum(ADMIN_PRODUCT_SORTS).default("newest"),
  page: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().min(1)).default(1),
  pageSize: z
    .preprocess((v) => (v === undefined ? 10 : Number(v)), z.number().int().min(1).max(50))
    .default(10),
});

export type AdminProductQuery = z.infer<typeof adminProductQuerySchema>;

export const bulkProductActionSchema = z.object({
  action: z.enum(["DELETE", "ACTIVATE", "DEACTIVATE"]),
  ids: z.array(z.string().uuid()).min(1),
});

export type BulkProductActionInput = z.infer<typeof bulkProductActionSchema>;

export const articleSectionSchema = z.object({
  layout: z.enum(ARTICLE_SECTION_LAYOUTS),
  markdown: z.string().max(100_000).default(""),
  mediaId: z.string().uuid().nullable().optional(),
  mediaSide: z.enum(ARTICLE_MEDIA_SIDES).default("START"),
  mediaShare: z.union([z.literal(20), z.literal(30), z.literal(40), z.literal(50), z.literal(60)]).default(50),
});

export type ArticleSectionInput = z.infer<typeof articleSectionSchema>;

export const upsertArticleSchema = z.object({
  slug: slugField,
  title: z.string().trim().min(1).max(120),
  excerpt: z.string().trim().max(400).optional(),
  coverMediaId: z.string().uuid().nullable().optional(),
  isPublished: z.boolean().default(false),
  isAbout: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
  sections: z.array(articleSectionSchema).max(40).default([]),
  productIds: z.array(z.string().uuid()).optional(),
});

export type UpsertArticleInput = z.infer<typeof upsertArticleSchema>;

export const updateMediaSchema = z.object({
  alt: z.string().trim().max(200).optional(),
});

export type UpdateMediaInput = z.infer<typeof updateMediaSchema>;

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
});

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;

export const updateOrderSchema = z.object({
  fullName: z.string().trim().min(2, "نام را وارد کنید").max(80),
  phone: iranianPhone,
  province: z.string().min(1, "استان را انتخاب کنید"),
  city: z.string().min(1, "شهر را انتخاب کنید"),
  addressLine: z.string().trim().min(8, "نشانی کامل را وارد کنید").max(400),
  postalCode: iranianPostalCode,
  notes: z.string().trim().max(500).nullable().optional(),
  shippingMethodId: z.string().uuid("روش ارسال را انتخاب کنید"),
  items: z.array(createOrderItemSchema).min(1, "سفارش نمی‌تواند خالی باشد"),
});

export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

export const upsertAdminNotificationSchema = z.object({
  intervalHours: z.number().int().min(1, "بازه باید دست‌کم ۱ ساعت باشد").max(720, "بازه نمی‌تواند بیشتر از ۷۲۰ ساعت باشد"),
  isActive: z.boolean(),
  phones: z
    .array(iranianPhone)
    .max(ADMIN_NOTIFICATION_MAX_PHONES, `حداکثر ${ADMIN_NOTIFICATION_MAX_PHONES} شماره`)
    .transform((phones) => [...new Set(phones)]),
});

export type UpsertAdminNotificationInput = z.infer<typeof upsertAdminNotificationSchema>;

export const adminNotificationKindSchema = z.enum(ADMIN_NOTIFICATION_KINDS);
