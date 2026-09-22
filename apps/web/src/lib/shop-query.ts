import { encodeSitePath } from "@magic-cottage/shared";

export type ShopSearch = {
  q: string;
  tag: string;
  sort: string;
  minPrice: string;
  maxPrice: string;
  page: string;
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
  };
}

export function shopFilterCount(search: ShopSearch, categorySlug?: string) {
  return [categorySlug, search.q, search.tag, search.minPrice || search.maxPrice, search.sort !== "newest"].filter(
    Boolean,
  ).length;
}

export function shopHref(pathname: string, search: ShopSearch, patch: Partial<ShopSearch> = {}) {
  const next = { ...search, ...patch };
  const qs = new URLSearchParams();
  if (next.q) qs.set("q", next.q);
  if (next.tag) qs.set("tag", next.tag);
  if (next.sort && next.sort !== "newest") qs.set("sort", next.sort);
  if (next.minPrice) qs.set("minPrice", next.minPrice);
  if (next.maxPrice) qs.set("maxPrice", next.maxPrice);
  if (next.page && next.page !== "1") qs.set("page", next.page);
  const serialized = qs.toString();
  return encodeSitePath(serialized ? `${pathname}?${serialized}` : pathname);
}
