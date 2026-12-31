import type { ProductCard } from "./types";

/** Eyebrow above a product title: matching collection, otherwise the product-type shelf. */
export function productTileEyebrow(
  product: Pick<ProductCard, "collection" | "shelf" | "primaryShelf" | "subcategory">,
  hideCategorySlugs: readonly string[] = [],
): string {
  if (product.collection?.name) return product.collection.name;
  const hidden = new Set(hideCategorySlugs.filter(Boolean));
  const shelf = product.shelf ?? product.primaryShelf ?? null;
  if (shelf?.name && !hidden.has(shelf.slug)) return shelf.name;
  const subcategory = product.subcategory;
  if (subcategory?.name && !hidden.has(subcategory.slug) && !(subcategory.parentSlug && hidden.has(subcategory.parentSlug))) {
    return subcategory.name;
  }
  return "";
}
