import { z } from "zod";

export const OAUTH_SCOPE_IDS = [
  "articles:read",
  "articles:write",
  "products:read",
  "products:write",
  "orders:read",
  "orders:write",
  "store:manage",
] as const;

export type OauthScope = (typeof OAUTH_SCOPE_IDS)[number];

export const OAUTH_SCOPES: { id: OauthScope; title: string; description: string }[] = [
  {
    id: "articles:read",
    title: "خواندن مقالات",
    description: "دیدن فهرست و متن مقاله‌ها، از جمله پیش‌نویس",
  },
  {
    id: "articles:write",
    title: "نوشتن مقالات",
    description: "ساخت، ویرایش و حذف مقاله و بارگذاری رسانهٔ آن",
  },
  {
    id: "products:read",
    title: "خواندن کالاها",
    description: "دیدن کالاها، تنوع‌ها، قیمت و موجودی",
  },
  {
    id: "products:write",
    title: "نوشتن کالاها",
    description: "ساخت و ویرایش کالا، قیمت، موجودی و تصویر",
  },
  {
    id: "orders:read",
    title: "خواندن سفارش‌ها",
    description: "دیدن سفارش‌ها و وضعیت ارسال",
  },
  {
    id: "orders:write",
    title: "مدیریت سفارش‌ها",
    description: "به‌روزرسانی سفارش، وضعیت ارسال و اقلام",
  },
  {
    id: "store:manage",
    title: "مدیریت فروشگاه",
    description: "قفسه، مجموعه، پروموشن، ارسال و تنظیمات فروشگاه",
  },
];

export function oauthScopeDetails(id: string) {
  return OAUTH_SCOPES.find((scope) => scope.id === id);
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** Exact redirect URIs: https everywhere, http only for loopback dev hosts. */
export function isOauthRedirectUri(value: string): boolean {
  if (!value || value.length > 500 || /\s/.test(value) || value.includes("*")) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.hash || url.username || url.password || !url.hostname) return false;
  if (url.protocol === "https:") return true;
  if (url.protocol !== "http:") return false;
  return LOOPBACK_HOSTS.has(url.hostname.toLowerCase());
}

const redirectUriSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(isOauthRedirectUri, "نشانی بازگشت باید https باشد؛ برای توسعه فقط localhost و 127.0.0.1 با http مجاز است");

export const createOauthClientSchema = z.object({
  name: z.string().trim().min(1, "نام برنامه را بنویسید").max(80, "نام خیلی بلند است"),
  redirectUris: z
    .array(redirectUriSchema)
    .min(1, "حداقل یک نشانی بازگشت لازم است")
    .max(10, "حداکثر ۱۰ نشانی")
    .refine((uris) => new Set(uris).size === uris.length, "نشانی بازگشت تکراری است"),
  scopes: z
    .array(z.enum(OAUTH_SCOPE_IDS))
    .min(1, "حداقل یک دسترسی را انتخاب کنید")
    .transform((scopes) => [...new Set(scopes)]),
  grantTypes: z
    .array(z.enum(["authorization_code", "refresh_token"]))
    .min(1)
    .default(["authorization_code", "refresh_token"])
    .transform((types) => [...new Set(types)])
    .refine((types) => types.includes("authorization_code"), "نوع authorization_code لازم است"),
  isConfidential: z.boolean().default(true),
});

export type CreateOauthClientInput = z.infer<typeof createOauthClientSchema>;
