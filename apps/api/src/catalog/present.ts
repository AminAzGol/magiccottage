import { computeSellPrice, isPromotionLive, type PromoInput } from "@magic-cottage/shared";
import type { ProductStatus } from "../generated/prisma/client.js";
import { coverUrl, galleryInclude, presentMedia, type GalleryJoin } from "./media";

export type PromoRow = {
  title: string;
  percent: number | null;
  amountToman: number | null;
  isActive: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  shelfId: string | null;
  collectionId: string | null;
};

type MediaRef = { id: string; url: string; alt: string; kind: "IMAGE" | "VIDEO"; mimeType: string | null };
type Variant = {
  id: string;
  label: string;
  colorHex: string | null;
  skuCode: string | null;
  stock: number;
  priceToman: number | null;
  isActive: boolean;
  sortOrder: number;
  media?: MediaRef | null;
};

export type ProductRecord = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  origin: { name: string };
  property: string;
  weightGram: number;
  priceToman: number;
  salePriceToman: number | null;
  status: ProductStatus;
  skuCode: string | null;
  stock: number;
  lowStockThreshold: number;
  hasVariants: boolean;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  salesCount: number;
  isFeatured: boolean;
  shelfId: string;
  collectionId: string | null;
  shelf: { id: string; slug: string; name: string };
  collection: { id: string; slug: string; name: string } | null;
  gallery: GalleryJoin[];
  tags: { id: string; slug: string; name: string }[];
  variants: Variant[];
};

export const productCatalogInclude = {
  origin: { select: { name: true } },
  shelf: { select: { id: true, slug: true, name: true } },
  collection: { select: { id: true, slug: true, name: true } },
  gallery: galleryInclude,
  tags: { select: { id: true, slug: true, name: true } },
  variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" as const }, include: { media: true } },
};

export const productAdminInclude = {
  origin: { select: { name: true } },
  shelf: { select: { id: true, slug: true, name: true } },
  collection: { select: { id: true, slug: true, name: true } },
  gallery: galleryInclude,
  tags: { select: { id: true, slug: true, name: true } },
  variants: { orderBy: { sortOrder: "asc" as const }, include: { media: true } },
};

export function livePromos(rows: PromoRow[], now = new Date()): PromoRow[] {
  return rows.filter((row) => isPromotionLive(row, now));
}

export function inheritedPromos(product: { shelfId: string; collectionId: string | null }, promos: PromoRow[]): PromoInput[] {
  return livePromos(promos)
    .filter(
      (promo) =>
        promo.shelfId === product.shelfId ||
        (product.collectionId && promo.collectionId === product.collectionId),
    )
    .map((promo) => ({ title: promo.title, percent: promo.percent, amountToman: promo.amountToman }));
}

export function effectiveStock(product: Pick<ProductRecord, "hasVariants" | "stock" | "variants">) {
  if (!product.hasVariants) return product.stock;
  return product.variants.filter((v) => v.isActive).reduce((sum, v) => sum + v.stock, 0);
}

export function defaultVariant(product: { variants: Variant[] }) {
  return product.variants.find((v) => v.isActive) ?? product.variants[0] ?? null;
}

export function memberInStock(product: ProductRecord) {
  return effectiveStock(product) > 0;
}

export function availability(product: ProductRecord, variant?: Variant | null) {
  if (variant) {
    const stock = variant.isActive ? variant.stock : 0;
    return { stock, soldOut: stock < 1 };
  }
  const stock = effectiveStock(product);
  return { stock, soldOut: stock < 1 };
}

export function basePriceForVariant(product: ProductRecord, variant?: Variant | null) {
  if (variant?.priceToman != null && variant.priceToman > 0) return variant.priceToman;
  return product.priceToman;
}

export function presentProduct(product: ProductRecord, promos: PromoRow[], variantId?: string) {
  const variant =
    (variantId ? product.variants.find((v) => v.id === variantId) : null) ?? defaultVariant(product);
  const baseToman = basePriceForVariant(product, variant ?? undefined);
  const priced = computeSellPrice({
    baseToman,
    salePriceToman: product.salePriceToman,
    promotions: inheritedPromos(product, promos),
  });
  const { stock, soldOut } = availability(product, variant ?? undefined);
  const media = presentMedia(product.gallery);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    subtitle: product.subtitle,
    description: product.description,
    origin: product.origin.name,
    property: product.property,
    weightGram: product.weightGram,
    lengthCm: product.lengthCm,
    widthCm: product.widthCm,
    heightCm: product.heightCm,
    status: product.status,
    skuCode: product.skuCode,
    salePriceToman: product.salePriceToman,
    lowStockThreshold: product.lowStockThreshold,
    hasVariants: product.hasVariants,
    isFeatured: product.isFeatured,
    priceToman: priced.priceToman,
    compareAtToman: priced.compareAtToman,
    promotion: priced.promotion,
    stock,
    soldOut,
    shelf: product.shelf,
    collection: product.collection,
    media,
    images: media,
    imageUrl: coverUrl(media),
    tags: product.tags,
    variants: product.variants.map((v) => ({
      id: v.id,
      label: v.label,
      colorHex: v.colorHex,
      skuCode: v.skuCode,
      stock: v.stock,
      priceToman: v.priceToman,
      isActive: v.isActive,
      sortOrder: v.sortOrder,
      imageUrl: v.media?.url ?? null,
    })),
    selectedVariantId: variant?.id ?? null,
  };
}

export function presentCollectionPrice(
  baseSum: number,
  discountPercent: number | null | undefined,
  promos: PromoInput[],
) {
  return computeSellPrice({ baseToman: baseSum, discountPercent, promotions: promos });
}
