import { z } from "zod";
import { ORDER_STATUSES, PRODUCT_SORTS } from "./constants";

export const iranianPhone = z
  .string()
  .regex(/^09\d{9}$/, "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد");

export const iranianPostalCode = z
  .string()
  .regex(/^\d{10}$/, "کد پستی باید ۱۰ رقم باشد");

export const createOrderItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(99),
});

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

export const orderLookupSchema = z.object({
  code: z.string().trim().min(3),
  phone: iranianPhone,
});

export type OrderLookupInput = z.infer<typeof orderLookupSchema>;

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

export const adminLoginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;

export const upsertCategorySchema = z.object({
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400).optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export type UpsertCategoryInput = z.infer<typeof upsertCategorySchema>;

export const upsertTagSchema = z.object({
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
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

export const upsertProductSchema = z.object({
  slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(1).max(120),
  collectionLine: z.string().trim().min(1).max(80),
  subtitle: z.string().trim().min(1).max(80),
  description: z.string().trim().min(1).max(2000),
  catalogNo: z.string().trim().min(1).max(20),
  origin: z.string().trim().min(1).max(80),
  property: z.string().trim().min(1).max(80),
  weightGram: z.number().int().positive(),
  priceToman: z.number().int().positive(),
  compareAtToman: z.number().int().positive().nullable().optional(),
  stock: z.number().int().min(0),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  categoryId: z.string().uuid(),
  tagIds: z.array(z.string().uuid()).optional(),
});

export type UpsertProductInput = z.infer<typeof upsertProductSchema>;

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
});

export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
