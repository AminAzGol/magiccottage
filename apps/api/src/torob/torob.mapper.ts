import { encodeSitePath, normalizeSlug } from "@magic-cottage/shared";
import { presentProduct, type ProductRecord, type PromoRow } from "../catalog/present";

export type TorobProductSource = ProductRecord & {
  createdAt: Date;
  updatedAt: Date;
};

export type TorobProductDto = {
  page_unique: string;
  page_url: string;
  title: string;
  subtitle?: string;
  current_price: number;
  old_price?: number;
  availability: boolean;
  category_name?: string;
  image_links: string[];
  short_desc?: string;
  spec: Record<string, string | number>;
  date_added: string;
  date_updated: string;
};

export type TorobListResponse = {
  api_version: "torob_api_v3";
  current_page: number | null;
  total: number | null;
  max_pages: number | null;
  next_cursor: string | null;
  products: TorobProductDto[];
};

export function clampText(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max);
}

/** Asia/Tehran is fixed UTC+03:30 (no DST). */
export function formatTorobDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}+03:30`;
}

export function productPageUrl(siteOrigin: string, slug: string): string {
  const origin = siteOrigin.replace(/\/$/, "");
  return `${origin}${encodeSitePath(`/product/${slug}`)}`;
}

export function slugFromPageUrl(pageUrl: string): string | null {
  try {
    const pathname = decodeURIComponent(new URL(pageUrl).pathname).replace(/\/+$/, "");
    const match = pathname.match(/\/product\/([^/]+)$/);
    if (!match?.[1]) return null;
    return normalizeSlug(match[1]) || match[1];
  } catch {
    return null;
  }
}

function buildSpec(product: ProductRecord): Record<string, string | number> {
  const spec: Record<string, string | number> = {};
  if (product.origin?.name?.trim()) spec["مبدا"] = clampText(product.origin.name, 200);
  if (product.property?.trim()) spec["ویژگی"] = clampText(product.property, 200);
  if (product.weightGram > 0) spec["وزن (گرم)"] = product.weightGram;
  if (product.lengthCm != null) spec["طول (سانتی‌متر)"] = product.lengthCm;
  if (product.widthCm != null) spec["عرض (سانتی‌متر)"] = product.widthCm;
  if (product.heightCm != null) spec["ارتفاع (سانتی‌متر)"] = product.heightCm;
  return spec;
}

/** Maps a catalog product to Torob v3. Returns null when the product has no images. */
export function toTorobProduct(
  product: TorobProductSource,
  promos: PromoRow[],
  siteOrigin: string,
): TorobProductDto | null {
  const presented = presentProduct(product, promos);
  const image_links = presented.media
    .filter((item) => item.kind === "IMAGE" && item.url)
    .map((item) => clampText(item.url, 1000))
    .filter(Boolean);
  if (!image_links.length) return null;

  const available = !presented.soldOut;
  const current_price = available ? Math.max(0, Math.round(presented.priceToman)) : 0;
  const compareAt = presented.compareAtToman;
  const old_price =
    available && compareAt != null && compareAt > presented.priceToman
      ? Math.round(compareAt)
      : undefined;

  const subtitle = product.subtitle?.trim() ? clampText(product.subtitle, 500) : undefined;
  const short_desc = product.description?.trim() ? clampText(product.description, 500) : undefined;
  const category_name = product.primaryShelf?.name?.trim()
    ? clampText(product.primaryShelf.name, 200)
    : product.shelves[0]?.name?.trim()
      ? clampText(product.shelves[0].name, 200)
      : undefined;

  return {
    page_unique: clampText(product.id, 200),
    page_url: clampText(productPageUrl(siteOrigin, product.slug), 1500),
    title: clampText(product.name, 500),
    ...(subtitle ? { subtitle } : {}),
    current_price,
    ...(old_price !== undefined ? { old_price } : {}),
    availability: available,
    ...(category_name ? { category_name } : {}),
    image_links,
    ...(short_desc ? { short_desc } : {}),
    spec: buildSpec(product),
    date_added: formatTorobDate(product.createdAt),
    date_updated: formatTorobDate(product.updatedAt),
  };
}

export type TorobRequest =
  | { mode: "page"; page: number; sort: string }
  | { mode: "cursor"; cursor: string | null; sort: string }
  | { mode: "urls"; page_urls: string[] }
  | { mode: "uniques"; page_uniques: string[] };

export function parseTorobRequest(body: unknown): { ok: true; value: TorobRequest } | { ok: false; error: string } {
  if (body == null || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "request body must be a JSON object" };
  }
  const raw = body as Record<string, unknown>;
  const keys = Object.keys(raw);
  if (!keys.length) {
    return { ok: false, error: "request body is empty" };
  }

  const hasUrls = "page_urls" in raw;
  const hasUniques = "page_uniques" in raw;
  const hasPage = "page" in raw;
  const hasCursor = "cursor" in raw;
  const hasSort = "sort" in raw;

  // Cursor mode: sort without page (cursor optional on first request)
  const isCursorMode = hasSort && !hasPage && !hasUrls && !hasUniques;
  const isPageMode = hasPage;

  if (hasUrls) {
    if (hasUniques || hasPage || hasCursor || hasSort) {
      return { ok: false, error: "page_urls cannot be combined with other parameters" };
    }
    if (!Array.isArray(raw.page_urls) || raw.page_urls.length < 1 || !raw.page_urls.every((u) => typeof u === "string")) {
      return { ok: false, error: "page_urls must be a non-empty list of strings" };
    }
    return { ok: true, value: { mode: "urls", page_urls: raw.page_urls as string[] } };
  }

  if (hasUniques) {
    if (hasPage || hasCursor || hasSort) {
      return { ok: false, error: "page_uniques cannot be combined with other parameters" };
    }
    if (
      !Array.isArray(raw.page_uniques) ||
      raw.page_uniques.length < 1 ||
      !raw.page_uniques.every((u) => typeof u === "string")
    ) {
      return { ok: false, error: "page_uniques must be a non-empty list of strings" };
    }
    return { ok: true, value: { mode: "uniques", page_uniques: raw.page_uniques as string[] } };
  }

  if (isPageMode) {
    if (hasCursor) {
      return { ok: false, error: "page and cursor cannot be combined" };
    }
    if (!hasSort) {
      return { ok: false, error: "sort parameter is not provided" };
    }
    if (typeof raw.sort !== "string") {
      return { ok: false, error: "sort parameter is invalid" };
    }
    if (typeof raw.page !== "number" || !Number.isInteger(raw.page) || raw.page < 1) {
      return { ok: false, error: "page must be an integer starting from 1" };
    }
    if ("limit" in raw || "size" in raw) {
      return { ok: false, error: "limit and size are not allowed" };
    }
    return { ok: true, value: { mode: "page", page: raw.page, sort: raw.sort } };
  }

  if (isCursorMode) {
    if (typeof raw.sort !== "string") {
      return { ok: false, error: "sort parameter is invalid" };
    }
    if (raw.sort !== "product_id_desc") {
      return { ok: false, error: "cursor pagination requires sort product_id_desc" };
    }
    if ("limit" in raw || "size" in raw) {
      return { ok: false, error: "page, limit, and size are not allowed with cursor" };
    }
    if (hasCursor && typeof raw.cursor !== "string") {
      return { ok: false, error: "cursor must be a string" };
    }
    return {
      ok: true,
      value: { mode: "cursor", cursor: hasCursor ? (raw.cursor as string) : null, sort: raw.sort },
    };
  }

  return { ok: false, error: "invalid request parameters" };
}
