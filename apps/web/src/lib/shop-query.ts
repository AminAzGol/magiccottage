import { encodeSitePath } from "@magic-cottage/shared";

export type ShopSearch = {
  q: string;
  tag: string;
  sort: string;
  minPrice: string;
  maxPrice: string;
  page: string;
  craft: string;
  inStock: string;
  theme: string;
};

function one(sp: Record<string, string | string[] | undefined>, key: string) {
  const value = sp[key];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function parseShopSearch(sp: Record<string, string | string[] | undefined>): ShopSearch {
  return {
    q: one(sp, "q"),
    tag: one(sp, "tag"),
    sort: one(sp, "sort") || "newest",
    minPrice: one(sp, "minPrice"),
    maxPrice: one(sp, "maxPrice"),
    page: one(sp, "page") || "1",
    craft: one(sp, "craft"),
    inStock: one(sp, "inStock"),
    theme: one(sp, "theme"),
  };
}

export function parseShopSearchParams(sp: Pick<URLSearchParams, "get">): ShopSearch {
  return {
    q: sp.get("q") ?? "",
    tag: sp.get("tag") ?? "",
    sort: sp.get("sort") || "newest",
    minPrice: sp.get("minPrice") ?? "",
    maxPrice: sp.get("maxPrice") ?? "",
    page: sp.get("page") || "1",
    craft: sp.get("craft") ?? "",
    inStock: sp.get("inStock") ?? "",
    theme: sp.get("theme") ?? "",
  };
}

export function shopFilterCount(search: ShopSearch, _categorySlug?: string) {
  return [
    search.q,
    search.tag,
    search.craft,
    search.inStock,
    search.theme,
    search.minPrice || search.maxPrice,
    search.sort !== "newest",
  ].filter(Boolean).length;
}

export function shopProductQuery(input: {
  categorySlug?: string;
  subcategorySlug?: string;
  themeSlug?: string;
  q?: string;
  tag?: string;
  sort?: string;
  minPrice?: string;
  maxPrice?: string;
  page?: string;
  craft?: string;
  inStock?: string;
  theme?: string;
}): URLSearchParams {
  const query = new URLSearchParams();
  if (input.categorySlug) query.set("category", input.categorySlug);
  if (input.subcategorySlug) query.set("subcategory", input.subcategorySlug);
  if (input.themeSlug) query.set("theme", input.themeSlug);
  if (input.theme) query.set("theme", input.theme);
  if (input.q) query.set("q", input.q);
  if (input.tag) query.set("tag", input.tag);
  if (input.sort) query.set("sort", input.sort);
  if (input.minPrice) query.set("minPrice", input.minPrice);
  if (input.maxPrice) query.set("maxPrice", input.maxPrice);
  if (input.craft) query.set("craft", input.craft);
  if (input.inStock) query.set("inStock", input.inStock);
  query.set("page", input.page || "1");
  query.set("pageSize", "12");
  return query;
}

export function shopHref(pathname: string, search: ShopSearch, patch: Partial<ShopSearch> = {}) {
  const next = { ...search, ...patch };
  const qs = new URLSearchParams();
  if (next.q) qs.set("q", next.q);
  if (next.tag) qs.set("tag", next.tag);
  if (next.sort && next.sort !== "newest") qs.set("sort", next.sort);
  if (next.minPrice) qs.set("minPrice", next.minPrice);
  if (next.maxPrice) qs.set("maxPrice", next.maxPrice);
  if (next.craft) qs.set("craft", next.craft);
  if (next.inStock) qs.set("inStock", next.inStock);
  if (next.theme) qs.set("theme", next.theme);
  if (next.page && next.page !== "1") qs.set("page", next.page);
  const serialized = qs.toString();
  return encodeSitePath(serialized ? `${pathname}?${serialized}` : pathname);
}
