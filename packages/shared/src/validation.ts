export const FIELD_LABELS_FA: Record<string, string> = {
  name: "نام",
  slug: "slug",
  subtitle: "زیرعنوان",
  description: "شرح",
  origin: "خاستگاه",
  property: "خاصیت",
  weightGram: "وزن (گرم)",
  lengthCm: "طول (سانتی‌متر)",
  widthCm: "عرض (سانتی‌متر)",
  heightCm: "ارتفاع (سانتی‌متر)",
  priceToman: "قیمت پایه",
  discountPercent: "تخفیف٪",
  kind: "نوع موجودی",
  uniqueAvailable: "موجود بودن تک‌قلم",
  isFeatured: "نمایش در صفحه خانه",
  isActive: "وضعیت",
  shelfIds: "قفسه",
  shelfId: "قفسه",
  collectionIds: "مجموعه",
  collectionId: "مجموعه",
  tagNames: "برچسب",
  tagIds: "برچسب",
  stock: "موجودی",
  options: "گزینه‌ها",
  values: "مقادیر",
  skus: "گونهٔ موجودی",
  isDefault: "پیش‌فرض",
  pieces: "گونه",
  mediaIds: "رسانه",
  mediaId: "تصویر",
  imageUrl: "تصویر",
  title: "عنوان",
  excerpt: "خلاصه",
  coverMediaId: "جلد",
  isPublished: "انتشار",
  isAbout: "صفحهٔ درباره ما",
  sortOrder: "ترتیب",
  startsAt: "شروع",
  endsAt: "پایان",
  percent: "درصد",
  amountToman: "مبلغ",
  estimatedDays: "زمان ارسال",
  sections: "بخش",
  markdown: "متن",
  mediaSide: "سمت تصویر",
  mediaShare: "پهنای تصویر",
  productIds: "کالاها",
  alt: "متن جایگزین",
  username: "نام کاربری",
  password: "گذرواژه",
  fullName: "نام",
  phone: "موبایل",
  province: "استان",
  city: "شهر",
  addressLine: "نشانی",
  postalCode: "کد پستی",
  notes: "یادداشت",
  shippingMethodId: "روش ارسال",
  items: "اقلام سفارش",
  code: "کد",
  discountCode: "کد تخفیف",
  maxDiscountToman: "سقف تخفیف",
  minSubtotalToman: "حداقل خرید",
  usageLimit: "سقف استفاده",
};

type ZodIssueLike = {
  code: string;
  path: PropertyKey[];
  message: string;
  origin?: string;
  minimum?: unknown;
  maximum?: unknown;
  inclusive?: boolean;
  expected?: string;
  received?: string;
  format?: string;
};

export type ValidationIssue = {
  field: string;
  path: string;
  label: string;
  message: string;
};

function isPersian(text: string) {
  return /[\u0600-\u06FF]/.test(text);
}

function asNumber(value: unknown) {
  return typeof value === "number" ? value : Number(value);
}

export function fieldLabelFa(path: PropertyKey[] | string): string {
  const parts = (Array.isArray(path) ? path : path.split(".")).filter((part) => part !== "");
  if (!parts.length) return "این فیلد";

  const root = String(parts[0]);
  const index = parts.find((part) => typeof part === "number" || /^\d+$/.test(String(part)));
  const n = index == null ? null : Number(index) + 1;
  const leaf = String(parts[parts.length - 1]);
  const leafLabel = FIELD_LABELS_FA[leaf];
  const rootLabel = FIELD_LABELS_FA[root] ?? root;

  if (root === "pieces") {
    if (n && leafLabel && leaf !== "pieces") return `${leafLabel} (گونه ${n})`;
    if (n) return `گونه ${n}`;
    return rootLabel;
  }
  if (root === "skus") {
    if (n && leafLabel && leaf !== "skus") return `${leafLabel} (گونه ${n})`;
    if (n) return `گونهٔ موجودی ${n}`;
    return rootLabel;
  }
  if (root === "options") {
    if (n && leafLabel && leaf !== "options") return `${leafLabel} (گزینه ${n})`;
    if (n) return `گزینه ${n}`;
    return rootLabel;
  }
  if (root === "sections") {
    if (n && leafLabel && leaf !== "sections") return `${leafLabel} (بخش ${n})`;
    if (n) return `بخش ${n}`;
    return rootLabel;
  }
  if (leafLabel) return leafLabel;
  return rootLabel;
}

export function translateZodMessage(issue: ZodIssueLike): string {
  if (isPersian(issue.message)) return issue.message;

  if (issue.code === "too_small") {
    const min = asNumber(issue.minimum);
    if (issue.origin === "string") return min <= 1 ? "این فیلد را پر کنید" : `حداقل ${min} نویسه وارد کنید`;
    if (issue.origin === "number") {
      if (min <= 0) return "نباید منفی باشد";
      if (min === 1) return "باید عدد مثبت باشد";
      return `باید دست‌کم ${min} باشد`;
    }
    if (issue.origin === "array") return min <= 1 ? "دست‌کم یک مورد لازم است" : `دست‌کم ${min} مورد لازم است`;
    return "مقدار خیلی کوچک است";
  }

  if (issue.code === "too_big") {
    const max = asNumber(issue.maximum);
    if (issue.origin === "string") return `حداکثر ${max} نویسه`;
    if (issue.origin === "number") return `نباید بیشتر از ${max} باشد`;
    if (issue.origin === "array") return `حداکثر ${max} مورد`;
    return "مقدار خیلی بزرگ است";
  }

  if (issue.code === "invalid_type") {
    if (issue.expected === "number" || issue.received === "NaN") return "عدد معتبر وارد کنید";
    if (issue.expected === "string") return "متن وارد کنید";
    if (issue.expected === "boolean") return "این گزینه را مشخص کنید";
    if (issue.expected === "array") return "فهرست نامعتبر است";
    return "مقدار نامعتبر است";
  }

  if (issue.code === "invalid_format") {
    if (issue.format === "uuid") return "شناسه نامعتبر است";
    if (issue.format === "regex") return "قالب نادرست است";
    return "قالب نادرست است";
  }

  if (issue.code === "invalid_value") return "این گزینه معتبر نیست";

  return "مقدار نامعتبر است";
}

export function formatZodIssues(issues: ZodIssueLike[]): ValidationIssue[] {
  return issues.map((issue) => {
    const path = issue.path.map(String).join(".");
    const named = [...issue.path].reverse().find((part) => typeof part === "string" && !/^\d+$/.test(part));
    return {
      field: named ? String(named) : path,
      path,
      label: fieldLabelFa(issue.path),
      message: translateZodMessage(issue),
    };
  });
}

export function formatIssueLine(issue: { label?: string; field?: string; path?: string; message: string }) {
  const label = issue.label || (issue.field ? fieldLabelFa(issue.field) : issue.path ? fieldLabelFa(issue.path) : "");
  const text = issue.message.trim();
  if (!label) return text;
  if (text.startsWith(`${label}:`) || text.startsWith(`${label}：`)) return text;
  return `${label}: ${text}`;
}
