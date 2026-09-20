import { applyDiscount } from "@magic-cottage/shared";
import type { ProductCard, ProductVariant } from "./types";

export function variantPrice(product: ProductCard, variant: ProductVariant | null) {
  const listBase = variant?.priceToman ?? product.compareAtToman ?? product.priceToman;
  if (product.salePriceToman != null && product.salePriceToman > 0 && product.salePriceToman < listBase) {
    return { price: product.salePriceToman, compareAt: listBase };
  }
  const compareAt = product.compareAtToman ?? (variant?.priceToman ? variant.priceToman : null);
  const price = variant?.priceToman
    ? applyDiscount(variant.priceToman, compareAt && compareAt > product.priceToman ? undefined : null)
    : product.priceToman;
  return { price, compareAt: compareAt ?? (price < listBase ? listBase : null) };
}
