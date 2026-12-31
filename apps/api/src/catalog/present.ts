import { computeSellPrice, isMugThemeSlug, isPromotionLive, type PromoInput } from "@magic-cottage/shared";
import type { ProductKind } from "../generated/prisma/client.js";
import { coverUrl, galleryInclude, presentMedia, presentMediaItem, type GalleryJoin } from "./media";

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

type OptionValue = { id: string; label: string; sortOrder: number };
type Option = { id: string; name: string; sortOrder: number; values: OptionValue[] };
type MediaRef = { id: string; url: string; alt: string; kind: "IMAGE" | "VIDEO"; mimeType: string | null };
type Sku = {
  id: string;
  stock: number;
  isDefault: boolean;
  isActive: boolean;
  optionValues: { id: string; label: string }[];
  media?: MediaRef | null;
};
type Piece = {
  id: string;
  name: string;
  attributes: unknown;
  imageUrl: string | null;
  isAvailable: boolean;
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
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  priceToman: number;
  discountPercent: number | null;
  kind: ProductKind;
  uniqueAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  shelves: { id: string; slug: string; name: string }[];
  primaryShelf?: { id: string; slug: string; name: string } | null;
  subcategory?: { id: string; slug: string; name: string; parent?: { slug: string } | null } | null;
  themes?: { id: string; slug: string; name: string; isIndexable?: boolean; isActive?: boolean; sortOrder?: number }[];
  craftStyle?: "SCULPTED" | "HAND_PAINTED" | null;
  collections: { id: string; slug: string; name: string; isActive?: boolean; _count?: { products: number } }[];
  gallery: GalleryJoin[];
  tags: { id: string; slug: string; name: string }[];
  options: Option[];
  skus: Sku[];
  pieces: Piece[];
};

function derivedMugTheme(product: ProductRecord) {
  if (product.primaryShelf?.slug !== "mugs") return null;
  const theme = [...(product.themes ?? [])]
    .filter((row) => row.isActive !== false && isMugThemeSlug(row.slug))
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0];
  if (!theme) return null;
  return { id: theme.id, slug: theme.slug, name: theme.name, parentSlug: "mugs" };
}

export const productCatalogInclude = {
  origin: { select: { name: true } },
  shelves: { select: { id: true, slug: true, name: true } },
  primaryShelf: { select: { id: true, slug: true, name: true } },
  subcategory: { select: { id: true, slug: true, name: true, parent: { select: { slug: true } } } },
  themes: { select: { id: true, slug: true, name: true, isIndexable: true, isActive: true, sortOrder: true } },
  collections: {
    select: {
      id: true,
      slug: true,
      name: true,
      isActive: true,
      _count: { select: { products: { where: { isActive: true } } } },
    },
  },
  gallery: galleryInclude,
  tags: { select: { id: true, slug: true, name: true } },
  options: {
    orderBy: { sortOrder: "asc" as const },
    include: { values: { orderBy: { sortOrder: "asc" as const } } },
  },
  skus: { where: { isActive: true }, include: { optionValues: true, media: true } },
  pieces: { orderBy: { sortOrder: "asc" as const }, include: { media: true } },
};

export function livePromos(rows: PromoRow[], now = new Date()): PromoRow[] {
  return rows.filter((row) => isPromotionLive(row, now));
}

export function inheritedPromos(
  product: { shelves: { id: string }[]; collections: { id: string }[]; primaryShelf?: { id: string } | null },
  promos: PromoRow[],
): PromoInput[] {
  const shelfIds = new Set(product.shelves.map((shelf) => shelf.id));
  if (product.primaryShelf?.id) shelfIds.add(product.primaryShelf.id);
  const collectionIds = new Set(product.collections.map((collection) => collection.id));
  return livePromos(promos)
    .filter(
      (promo) =>
        (promo.shelfId && shelfIds.has(promo.shelfId)) ||
        (promo.collectionId && collectionIds.has(promo.collectionId)),
    )
    .map((promo) => ({ title: promo.title, percent: promo.percent, amountToman: promo.amountToman }));
}

export function defaultSku(product: { skus: Sku[] }) {
  return product.skus.find((sku) => sku.isDefault) ?? product.skus[0] ?? null;
}

export function skuLabel(sku: Sku) {
  return sku.optionValues.map((value) => value.label).join(" / ") || null;
}

export function availability(product: ProductRecord) {
  if (product.kind === "UNIQUE") {
    const stock = product.uniqueAvailable ? 1 : 0;
    return { stock, soldOut: stock < 1 };
  }
  if (product.kind === "VARIANT") {
    const stock = product.pieces.filter((piece) => piece.isAvailable).length;
    return { stock, soldOut: stock < 1 };
  }
  const stock = product.skus.reduce((sum, sku) => sum + sku.stock, 0);
  return { stock, soldOut: stock < 1 };
}

export function memberInStock(product: ProductRecord) {
  if (product.kind === "UNIQUE") return product.uniqueAvailable;
  if (product.kind === "VARIANT") {
    return product.pieces.length > 0 && product.pieces.every((piece) => piece.isAvailable);
  }
  const sku = defaultSku(product);
  return Boolean(sku && sku.stock >= 1);
}

export function presentProduct(product: ProductRecord, promos: PromoRow[]) {
  const priced = computeSellPrice({
    baseToman: product.priceToman,
    discountPercent: product.discountPercent,
    promotions: inheritedPromos(product, promos),
  });
  const { stock, soldOut } = availability(product);
  const media = presentMedia(product.gallery);
  const activeCollections = product.collections.filter((collection) => collection.isActive !== false);
  const matching =
    activeCollections.find((collection) => {
      const count = collection._count?.products ?? 0;
      return count >= 3 && count <= 7;
    }) ?? null;
  const primary = product.primaryShelf ?? product.shelves[0] ?? null;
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
    kind: product.kind,
    discountPercent: product.discountPercent,
    uniqueAvailable: product.uniqueAvailable,
    isFeatured: product.isFeatured,
    priceToman: priced.priceToman,
    compareAtToman: priced.compareAtToman,
    promotion: priced.promotion,
    stock,
    soldOut,
    shelves: product.shelves,
    collections: activeCollections.map(({ id, slug, name }) => ({ id, slug, name })),
    primaryShelf: product.primaryShelf ?? null,
    subcategory: derivedMugTheme(product) ?? (product.subcategory
      ? {
          id: product.subcategory.id,
          slug: product.subcategory.slug,
          name: product.subcategory.name,
          parentSlug: product.subcategory.parent?.slug ?? null,
        }
      : null),
    themes: (product.themes ?? []).map(({ id, slug, name, isIndexable }) => ({ id, slug, name, isIndexable })),
    craftStyle: product.craftStyle ?? null,
    shelf: primary,
    collection: matching ? { id: matching.id, slug: matching.slug, name: matching.name } : null,
    media,
    images: media,
    imageUrl: coverUrl(media),
    tags: product.tags,
    options: product.options.map((option) => ({
      id: option.id,
      name: option.name,
      values: option.values.map((value) => ({ id: value.id, label: value.label })),
    })),
    skus: product.skus.map((sku) => ({
      id: sku.id,
      stock: sku.stock,
      isDefault: sku.isDefault,
      label: skuLabel(sku),
      optionValueIds: sku.optionValues.map((value) => value.id),
      imageUrl: sku.media?.url ?? null,
    })),
    pieces: product.pieces.map((piece) => ({
      id: piece.id,
      name: piece.name,
      attributes: piece.attributes,
      media: presentMediaItem(piece.media),
      imageUrl: piece.media?.url ?? piece.imageUrl,
      isAvailable: piece.isAvailable,
      sortOrder: piece.sortOrder,
    })),
  };
}

export function presentCollectionPrice(
  baseSum: number,
  discountPercent: number | null | undefined,
  promos: PromoInput[],
) {
  return computeSellPrice({ baseToman: baseSum, discountPercent, promotions: promos });
}
