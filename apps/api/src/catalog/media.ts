import { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { validationError } from "./validation";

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

export function flattenAdminProduct<
  T extends {
    origin: { name: string };
    gallery: GalleryJoin[];
    skus: Array<{ media: MediaRow | null }>;
    pieces: Array<{ media: MediaRow | null; imageUrl: string | null }>;
  },
>(row: T) {
  const flat = flattenGallery(row);
  return {
    ...flat,
    origin: row.origin.name,
    skus: row.skus.map((sku) => ({
      ...sku,
      media: presentMediaItem(sku.media),
      imageUrl: sku.media?.url ?? null,
    })),
    pieces: row.pieces.map((piece) => ({
      ...piece,
      media: presentMediaItem(piece.media),
      imageUrl: piece.media?.url ?? piece.imageUrl,
    })),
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
  listing: { productId: string } | { collectionId: string } | { shelfId: string } | { themeId: string } | { articleId: string },
  mediaIds: string[] | undefined,
) {
  if (mediaIds === undefined) return;
  const ordered = orderedUnique(mediaIds);
  if (ordered.length) {
    const found = await tx.media.count({ where: { id: { in: ordered } } });
    if (found !== ordered.length) validationError([{ field: "mediaIds", message: "یکی از پرونده‌های رسانه پیدا نشد" }]);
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
  if ("themeId" in listing) {
    await tx.themeMedia.deleteMany({ where: { themeId: listing.themeId } });
    if (ordered.length) {
      await tx.themeMedia.createMany({
        data: ordered.map((mediaId, sortOrder) => ({ themeId: listing.themeId, mediaId, sortOrder })),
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
