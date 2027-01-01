import { z } from "zod";
import { PAYMENT_METHODS } from "./constants";
import {
  ARTICLE_MEDIA_SIDES,
  ARTICLE_SECTION_LAYOUTS,
  ORDER_STATUSES,
  ADMIN_NOTIFICATION_KINDS,
  ADMIN_NOTIFICATION_MAX_PHONES,
  PAYMENT_AUDIT_STATUSES,
  PRODUCT_KINDS,
  PRODUCT_SORTS,
  SMS_AUDIT_STATUSES,
  SHELF_KINDS,
  THEME_KINDS,
  CRAFT_STYLES,
  CRAFT_QUERY_VALUES,
} from "./constants";
import { normalizeIranianMobile, toLatinDigits } from "./format";
import { normalizeSlug, SLUG_PATTERN } from "./slug";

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

/** A crafted line is a sold-out item the shop makes after payment; it never reserves stock. */
const craftingFlag = z.boolean().optional();

export const createOrderItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("UNIQUE"),
    productId: z.string().uuid(),
    collectionId: z.string().uuid().optional(),
    crafting: craftingFlag,
  }),
  z.object({
    kind: z.literal("STANDARD"),
    productId: z.string().uuid(),
    skuId: z.string().uuid(),
    quantity: z.number().int().min(1).max(99),
    collectionId: z.string().uuid().optional(),
    crafting: craftingFlag,
  }),
  z.object({
    kind: z.literal("VARIANT"),
    productId: z.string().uuid(),
    pieceId: z.string().uuid(),
    collectionId: z.string().uuid().optional(),
    crafting: craftingFlag,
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
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default("zibal"),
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

export const startPaymentSchema = z.object({
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default("zibal"),
});

export type StartPaymentInput = z.infer<typeof startPaymentSchema>;

export const verifyPaymentSchema = z.object({
  trackId: z.string().trim().min(1, "شناسه پیگیری پرداخت نامعتبر است"),
  provider: z.enum(PAYMENT_METHODS).optional(),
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

const optionalSlug = z.preprocess((value) => {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const slug = normalizeSlug(value);
  if (!slug || slug.length > 80) return undefined;
  return slug;
}, z.string().optional());

const optionalInt = z.preprocess((v) => {
  if (v === "" || v === undefined || v === null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : v;
}, z.number().int().optional());

const optionalBool = z.preprocess((v) => {
  if (v === "true" || v === true || v === "1" || v === 1) return true;
  if (v === "false" || v === false || v === "0" || v === 0) return false;
  return undefined;
}, z.boolean().optional());

export const productQuerySchema = z.object({
  q: optionalString,
  category: optionalSlug,
  subcategory: optionalSlug,
  theme: optionalSlug,
  collection: optionalSlug,
  craft: z.preprocess((v) => (v === "" || v === undefined || v === null ? undefined : v), z.enum(CRAFT_QUERY_VALUES).optional()),
  inStock: optionalBool,
  tag: optionalSlug,
  minPrice: optionalInt,
  maxPrice: optionalInt,
  sort: z.enum(PRODUCT_SORTS).default("newest"),
  page: z.preprocess((v) => (v === undefined ? 1 : Number(v)), z.number().int().min(1)).default(1),
  pageSize: z
    .preprocess((v) => (v === undefined ? 12 : Number(v)), z.number().int().min(1).max(48))
    .default(12),
  featured: optionalBool,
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

const INT_MAX = 2_000_000_000;
const BIG_NUMBER = "عدد خیلی بزرگ است";

const SLUG_HINT = "فقط حروف فارسی یا لاتین کوچک، عدد و خط تیره";

const slugField = z
  .string()
  .trim()
  .min(1, "این فیلد را پر کنید")
  .max(80, "حداکثر ۸۰ نویسه")
  .transform((value) => normalizeSlug(value))
  .pipe(z.string().min(1, SLUG_HINT).max(80, "حداکثر ۸۰ نویسه").regex(SLUG_PATTERN, SLUG_HINT));

const mediaIdsField = z.array(z.string().uuid()).optional();

const faqItemSchema = z.object({
  question: z.string().trim().min(1).max(200),
  answer: z.string().trim().min(1).max(2000),
});

const optionalFaq = z.array(faqItemSchema).max(20).nullable().optional();
const optionalLongText = z.string().trim().max(20_000).nullable().optional();
const optionalSeoTitle = z.string().trim().max(120).nullable().optional();
const optionalSeoDescription = z.string().trim().max(320).nullable().optional();
const optionalHeading = z.string().trim().max(120).nullable().optional();

export const upsertCategorySchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(2000).optional(),
  sortOrder: z.number().int().min(0).max(100_000, BIG_NUMBER).default(0),
  mediaIds: mediaIdsField,
  kind: z.enum(SHELF_KINDS).optional(),
  parentId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
  isIndexable: z.boolean().optional(),
  showInNav: z.boolean().optional(),
  intro: optionalLongText,
  seoContent: optionalLongText,
  faq: optionalFaq,
  h1: optionalHeading,
  seoTitle: optionalSeoTitle,
  seoDescription: optionalSeoDescription,
});

export type UpsertCategoryInput = z.infer<typeof upsertCategorySchema>;

export const upsertCollectionSchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(2000).optional(),
  discountPercent: z.number().int().min(0).max(90).nullable().optional(),
  sortOrder: z.number().int().min(0).max(100_000, BIG_NUMBER).default(0),
  isActive: z.boolean().default(true),
  isIndexable: z.boolean().optional(),
  intro: optionalLongText,
  seoContent: optionalLongText,
  shelfId: z.string().uuid("قفسه را انتخاب کنید").nullable().optional(),
  productIds: z.array(z.string().uuid()).optional(),
  mediaIds: mediaIdsField,
});

export const upsertThemeSchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1).max(80),
  kind: z.enum(THEME_KINDS).optional(),
  intro: optionalLongText,
  seoContent: optionalLongText,
  faq: optionalFaq,
  h1: optionalHeading,
  seoTitle: optionalSeoTitle,
  seoDescription: optionalSeoDescription,
  mugH1: optionalHeading,
  mugSeoTitle: optionalSeoTitle,
  sortOrder: z.number().int().min(0).max(100_000, BIG_NUMBER).default(0),
  isActive: z.boolean().optional(),
  isIndexable: z.boolean().optional(),
  showInNav: z.boolean().optional(),
  productIds: z.array(z.string().uuid()).optional(),
  shelfIds: z.array(z.string().uuid()).optional(),
  mediaIds: mediaIdsField,
});

export type UpsertThemeInput = z.infer<typeof upsertThemeSchema>;

const sitePathField = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((value) => value.startsWith("/") && !value.startsWith("//") && !value.includes("://"), "مسیر باید با / شروع شود");

export const upsertRedirectSchema = z.object({
  sourcePath: sitePathField,
  targetPath: sitePathField,
  statusCode: z.union([z.literal(301), z.literal(302), z.literal(308)]).optional(),
  isActive: z.boolean().optional(),
  note: z.string().trim().max(400).nullable().optional(),
});

export type UpsertRedirectInput = z.infer<typeof upsertRedirectSchema>;

export type UpsertCollectionInput = z.infer<typeof upsertCollectionSchema>;

export const upsertTagSchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1).max(80),
});

export type UpsertTagInput = z.infer<typeof upsertTagSchema>;

export const upsertShippingSchema = z.object({
  name: z.string().trim().min(1).max(80),
  priceToman: z.number().int().min(0).max(INT_MAX, BIG_NUMBER),
  estimatedDays: z.number().int().min(1).max(30),
  isActive: z.boolean().default(true),
});

export type UpsertShippingInput = z.infer<typeof upsertShippingSchema>;

export const upsertPromotionSchema = z.object({
  title: z.string().trim().min(1).max(80),
  percent: z.number().int().min(1).max(90).nullable().optional(),
  amountToman: z.number().int().positive().max(INT_MAX, BIG_NUMBER).nullable().optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean().default(true),
  shelfId: z.string().uuid("قفسه را انتخاب کنید").nullable().optional(),
  collectionId: z.string().uuid("مجموعه را انتخاب کنید").nullable().optional(),
}).refine((v) => Boolean(v.percent) !== Boolean(v.amountToman), {
  message: "درصد یا مبلغ پروموشن را وارد کنید",
}).refine((v) => Boolean(v.shelfId) !== Boolean(v.collectionId), {
  message: "پروموشن باید روی قفسه یا مجموعه باشد",
}).refine((v) => !v.startsAt || !v.endsAt || new Date(v.endsAt).getTime() > new Date(v.startsAt).getTime(), {
  path: ["endsAt"],
  message: "پایان باید بعد از شروع باشد",
});

export type UpsertPromotionInput = z.infer<typeof upsertPromotionSchema>;

export const upsertSiteSettingSchema = z.object({
  key: z.string().trim().min(1).max(80),
  value: z.string().trim().max(200),
});

export type UpsertSiteSettingInput = z.infer<typeof upsertSiteSettingSchema>;

const optionSchema = z.object({
  name: z.string().trim().min(1).max(40),
  values: z.array(z.string().trim().min(1).max(40)).min(1),
});

const skuSchema = z.object({
  values: z.array(z.string().trim().min(1).max(40)),
  stock: z.number().int().min(0).max(1_000_000, "موجودی خیلی زیاد است"),
  isDefault: z.boolean().default(false),
  mediaId: z.string().uuid().nullable().optional(),
});

const pieceSchema = z.object({
  name: z.string().trim().min(1, "این فیلد را پر کنید").max(80, "حداکثر ۸۰ نویسه"),
  attributes: z.record(z.string(), z.string()).optional(),
  imageUrl: z.string().trim().max(400).optional(),
  mediaId: z.string().uuid().nullable().optional(),
  isAvailable: z.boolean().default(true),
});

const optionalCm = z
  .number({ error: "عدد معتبر وارد کنید" })
  .int("عدد صحیح وارد کنید")
  .positive("باید عدد مثبت باشد")
  .max(10_000, "اندازه خیلی بزرگ است")
  .nullable()
  .optional();

export type ProductInventoryIssue = { path: string; message: string };

export function productInventoryIssues(dto: {
  kind: string;
  pieces?: { name: string }[];
  options?: { name: string; values: string[] }[];
  skus?: { values: string[] }[];
}): ProductInventoryIssue[] {
  const issues: ProductInventoryIssue[] = [];
  if (dto.kind === "VARIANT") {
    if (!dto.pieces?.length) issues.push({ path: "pieces", message: "دست‌کم یک گونه اضافه کنید" });
    const names = new Set<string>();
    dto.pieces?.forEach((piece, index) => {
      if (names.has(piece.name)) issues.push({ path: `pieces.${index}.name`, message: "نام گونه تکراری است" });
      names.add(piece.name);
    });
    return issues;
  }
  if (dto.kind !== "STANDARD") return issues;

  const options = dto.options ?? [];
  if (!options.length) {
    if (dto.skus?.some((sku) => sku.values.length)) {
      issues.push({ path: "skus", message: "بدون گزینه، گونهٔ موجودی نباید مقدار داشته باشد" });
    }
    return issues;
  }

  const optionNames = new Set<string>();
  options.forEach((option, index) => {
    if (optionNames.has(option.name)) issues.push({ path: `options.${index}.name`, message: "نام گزینه تکراری است" });
    optionNames.add(option.name);
    const values = new Set<string>();
    option.values.forEach((value, valueIndex) => {
      if (values.has(value)) issues.push({ path: `options.${index}.values.${valueIndex}`, message: "مقدار تکراری است" });
      values.add(value);
    });
  });
  if (!dto.skus?.length) issues.push({ path: "skus", message: "برای گزینه‌ها گونهٔ موجودی لازم است" });
  const combos = new Set<string>();
  dto.skus?.forEach((sku, index) => {
    if (sku.values.length !== options.length) {
      issues.push({ path: `skus.${index}.values`, message: "مقادیر با گزینه‌ها هم‌خوان نیست" });
      return;
    }
    if (sku.values.some((value, valueIndex) => !options[valueIndex]?.values.includes(value))) {
      issues.push({ path: `skus.${index}.values`, message: "مقدار گزینه معتبر نیست" });
    }
    const key = sku.values.join("\0");
    if (combos.has(key)) issues.push({ path: `skus.${index}`, message: "ترکیب گونه تکراری است" });
    combos.add(key);
  });
  return issues;
}

function zodPath(path: string) {
  return path.split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part));
}

export const upsertProductSchema = z.object({
  slug: slugField,
  name: z.string().trim().min(1, "این فیلد را پر کنید").max(120, "حداکثر ۱۲۰ نویسه"),
  subtitle: z.string().trim().max(80, "حداکثر ۸۰ نویسه").default(""),
  description: z.string().trim().min(1, "این فیلد را پر کنید").max(2000, "حداکثر ۲۰۰۰ نویسه"),
  origin: z.string().trim().min(1, "این فیلد را پر کنید").max(80, "حداکثر ۸۰ نویسه"),
  property: z.string().trim().max(80, "حداکثر ۸۰ نویسه").default(""),
  weightGram: z
    .number({ error: "عدد معتبر وارد کنید" })
    .int("عدد صحیح وارد کنید")
    .positive("باید عدد مثبت باشد")
    .max(1_000_000, "وزن خیلی زیاد است"),
  lengthCm: optionalCm,
  widthCm: optionalCm,
  heightCm: optionalCm,
  priceToman: z
    .number({ error: "عدد معتبر وارد کنید" })
    .int("عدد صحیح وارد کنید")
    .positive("باید عدد مثبت باشد")
    .max(INT_MAX, BIG_NUMBER),
  discountPercent: z.number().int().min(0, "نباید منفی باشد").max(90, "حداکثر ۹۰٪").nullable().optional(),
  kind: z.enum(PRODUCT_KINDS),
  uniqueAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  shelfIds: z.array(z.string().uuid()).default([]),
  primaryShelfId: z.string().uuid().nullable().optional(),
  subcategoryId: z.string().uuid().nullable().optional(),
  themeIds: z.array(z.string().uuid()).optional(),
  craftStyle: z.enum(CRAFT_STYLES).nullable().optional(),
  collectionIds: z.array(z.string().uuid()).default([]),
  tagIds: z.array(z.string().uuid()).optional(),
  tagNames: z.array(z.string().trim().min(1).max(80)).optional(),
  stock: z.number().int().min(0).max(1_000_000, "موجودی خیلی زیاد است").optional(),
  options: z.array(optionSchema).optional(),
  skus: z.array(skuSchema).optional(),
  pieces: z.array(pieceSchema).optional(),
  mediaIds: mediaIdsField,
}).superRefine((dto, ctx) => {
  for (const issue of productInventoryIssues(dto)) {
    ctx.addIssue({ code: "custom", path: zodPath(issue.path), message: issue.message });
  }
});

export type UpsertProductInput = z.infer<typeof upsertProductSchema>;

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
  sortOrder: z.number().int().min(0).max(100_000, BIG_NUMBER).default(0),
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
