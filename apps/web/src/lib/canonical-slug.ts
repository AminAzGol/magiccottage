import { permanentRedirect } from "next/navigation";
import { encodeSitePath, normalizeSlug } from "@magic-cottage/shared";
import { shopHref, type ShopSearch } from "./shop-query";

/** Next may pass a path segment still percent-encoded. Decode once before folding. */
function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Send variant spellings to the stored slug so they are not indexed as separate URLs. */
export function redirectCanonicalSlug(basePath: string, slug: string): string {
  const decoded = decodeOnce(slug);
  const canonical = normalizeSlug(decoded);
  if (canonical && canonical !== decoded) permanentRedirect(encodeSitePath(`${basePath}/${canonical}`));
  return canonical || decoded;
}

/** Send a non-canonical shelf slug or tag query to the stored form. */
export function redirectCanonicalShop(categorySlug: string | undefined, search: ShopSearch, subSlug?: string) {
  const decodedCategory = categorySlug ? decodeOnce(categorySlug) : undefined;
  const decodedSub = subSlug ? decodeOnce(subSlug) : undefined;
  const decodedTag = decodeOnce(search.tag);
  const canonicalCategory = decodedCategory ? normalizeSlug(decodedCategory) : "";
  const canonicalSub = decodedSub ? normalizeSlug(decodedSub) : "";
  const canonicalTag = decodedTag ? normalizeSlug(decodedTag) : "";
  const categoryChanged = Boolean(decodedCategory && canonicalCategory && canonicalCategory !== decodedCategory);
  const subChanged = Boolean(decodedSub && canonicalSub && canonicalSub !== decodedSub);
  const tagChanged = canonicalTag !== decodedTag;
  const nextCategory = categoryChanged ? canonicalCategory : decodedCategory;
  const nextSub = subChanged ? canonicalSub : decodedSub;
  const nextSearch = tagChanged ? { ...search, tag: canonicalTag } : search;
  if (categoryChanged || subChanged || tagChanged) {
    const path = nextCategory ? (nextSub ? `/shop/${nextCategory}/${nextSub}` : `/shop/${nextCategory}`) : "/shop";
    permanentRedirect(shopHref(path, nextSearch));
  }
  return { categorySlug: nextCategory, subcategorySlug: nextSub, search: nextSearch };
}
