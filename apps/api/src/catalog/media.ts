import { BadRequestException } from "@nestjs/common";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";

type Tx = PrismaClient | Prisma.TransactionClient;

export const galleryInclude = {
  orderBy: { sortOrder: "asc" as const },
  include: { media: true },
};

export type MediaRow = { id: string; url: string; alt: string; kind: "IMAGE" | "VIDEO"; mimeType: string | null };

export type GalleryJoin = {
  sortOrder: number;
  media: MediaRow;
};

export function presentMediaItem(media: MediaRow | null | undefined) {
  if (!media) return null;
  return { id: media.id, url: media.url, alt: media.alt, kind: media.kind, mimeType: media.mimeType };
}

export function presentMedia(gallery: GalleryJoin[]) {
  return gallery.map((row) => ({
    id: row.media.id,
    url: row.media.url,
    alt: row.media.alt,
    kind: row.media.kind,
    mimeType: row.media.mimeType,
    sortOrder: row.sortOrder,
  }));
}

export function coverUrl(gallery: GalleryJoin[] | ReturnType<typeof presentMedia>) {
  const items = gallery.map((row) => ("media" in row ? row.media : row));
  return items.find((item) => item.kind === "IMAGE")?.url ?? null;
}

export function flattenGallery<T extends { gallery: GalleryJoin[] }>(row: T) {
  const media = presentMedia(row.gallery);
  return { ...row, media, images: media, imageUrl: coverUrl(media) };
}

export function variantSummary(variants: Array<{ label: string; colorHex: string | null; isActive: boolean }>) {
  const active = variants.filter((v) => v.isActive);
  if (active.length === 0) return { label: null as string | null, colorHex: null as string | null, count: 0 };
  if (active.length === 1) return { label: active[0].label, colorHex: active[0].colorHex, count: 1 };
  return { label: "چند رنگ", colorHex: null, count: active.length };
}

export function flattenAdminProduct<
  T extends {
    origin: { name: string };
    gallery: GalleryJoin[];
    hasVariants: boolean;
    stock: number;
    lowStockThreshold: number;
    variants: Array<{ label: string; colorHex: string | null; isActive: boolean; stock: number; media: MediaRow | null }>;
  },
>(row: T) {
  const flat = flattenGallery(row);
  const variants = row.variants.map((variant) => ({
    ...variant,
    media: presentMediaItem(variant.media),
    imageUrl: variant.media?.url ?? null,
  }));
  const listedStock = row.hasVariants
    ? variants.filter((v) => v.isActive).reduce((sum, v) => sum + v.stock, 0)
    : row.stock;
  return {
    ...flat,
    origin: row.origin.name,
    variants,
    listedStock,
    variantSummary: variantSummary(variants),
  };
}

function orderedUnique(ids: string[]) {
  const seen = new Set<string>();
  const next: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    next.push(id);
  }
  return next;
}

export async function syncGallery(
  tx: Tx,
  listing: { productId: string } | { collectionId: string } | { shelfId: string } | { articleId: string },
  mediaIds: string[] | undefined,
) {
  if (mediaIds === undefined) return;
  const ordered = orderedUnique(mediaIds);
  if (ordered.length) {
    const found = await tx.media.count({ where: { id: { in: ordered } } });
    if (found !== ordered.length) throw new BadRequestException("یکی از پرونده‌های رسانه پیدا نشد");
  }

  if ("productId" in listing) {
    await tx.productMedia.deleteMany({ where: { productId: listing.productId } });
    if (ordered.length) {
      await tx.productMedia.createMany({
        data: ordered.map((mediaId, sortOrder) => ({ productId: listing.productId, mediaId, sortOrder })),
      });
    }
    return;
  }
  if ("collectionId" in listing) {
    await tx.collectionMedia.deleteMany({ where: { collectionId: listing.collectionId } });
    if (ordered.length) {
      await tx.collectionMedia.createMany({
        data: ordered.map((mediaId, sortOrder) => ({ collectionId: listing.collectionId, mediaId, sortOrder })),
      });
    }
    return;
  }
  if ("shelfId" in listing) {
    await tx.shelfMedia.deleteMany({ where: { shelfId: listing.shelfId } });
    if (ordered.length) {
      await tx.shelfMedia.createMany({
        data: ordered.map((mediaId, sortOrder) => ({ shelfId: listing.shelfId, mediaId, sortOrder })),
      });
    }
    return;
  }
  await tx.articleMedia.deleteMany({ where: { articleId: listing.articleId } });
  if (ordered.length) {
    await tx.articleMedia.createMany({
      data: ordered.map((mediaId, sortOrder) => ({ articleId: listing.articleId, mediaId, sortOrder })),
    });
  }
}

export function listingFromMedia(row: {
  products: { product: { id: string; name: string; slug: string } }[];
  collections: { collection: { id: string; name: string; slug: string } }[];
  shelves: { shelf: { id: string; name: string; slug: string } }[];
  articles: { article: { id: string; title: string; slug: string } }[];
}) {
  return [
    ...row.products.map((join) => ({ type: "product" as const, ...join.product })),
    ...row.collections.map((join) => ({ type: "collection" as const, ...join.collection })),
    ...row.shelves.map((join) => ({ type: "shelf" as const, ...join.shelf })),
    ...row.articles.map((join) => ({
      type: "article" as const,
      id: join.article.id,
      name: join.article.title,
      slug: join.article.slug,
    })),
  ];
}

export const mediaListingInclude = {
  products: { include: { product: { select: { id: true, name: true, slug: true } } } },
  collections: { include: { collection: { select: { id: true, name: true, slug: true } } } },
  shelves: { include: { shelf: { select: { id: true, name: true, slug: true } } } },
  articles: { include: { article: { select: { id: true, title: true, slug: true } } } },
};
