import { NotFoundException } from "@nestjs/common";
import { mediaIdsFromMarkdown, type UpsertArticleInput } from "@magic-cottage/shared";
import { assertIssues, dedupe, duplicateSlugIssue, type FieldIssue } from "./validation";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { galleryInclude, presentMedia, syncGallery, type GalleryJoin } from "./media";
import {
  presentProduct,
  productCatalogInclude,
  type ProductRecord,
  type PromoRow,
} from "./present";

type Tx = PrismaClient | Prisma.TransactionClient;

type MediaRow = GalleryJoin["media"];

export const articleAdminListInclude = {
  cover: true,
  _count: { select: { sections: true, products: true } },
} as const;

export const articleAdminInclude = {
  cover: true,
  gallery: galleryInclude,
  sections: { orderBy: { sortOrder: "asc" as const }, include: { media: true } },
  products: {
    orderBy: { sortOrder: "asc" as const },
    include: { product: { select: { id: true, name: true, slug: true } } },
  },
} as const;

export const articlePublicInclude = {
  cover: true,
  gallery: galleryInclude,
  sections: { orderBy: { sortOrder: "asc" as const }, include: { media: true } },
  products: {
    orderBy: { sortOrder: "asc" as const },
    include: { product: { include: productCatalogInclude } },
  },
} as const;

function presentMediaItem(media: MediaRow | null | undefined) {
  if (!media) return null;
  return {
    id: media.id,
    url: media.url,
    alt: media.alt,
    kind: media.kind,
    mimeType: media.mimeType,
  };
}

function coverFields(cover: MediaRow | null | undefined) {
  const item = presentMediaItem(cover);
  return {
    cover: item,
    media: item ? [item] : [],
    imageUrl: item?.kind === "IMAGE" ? item.url : null,
  };
}

function collectMediaIds(dto: UpsertArticleInput) {
  const ids: string[] = [];
  if (dto.coverMediaId) ids.push(dto.coverMediaId);
  for (const section of dto.sections) {
    if (section.layout === "SPLIT" && section.mediaId) ids.push(section.mediaId);
    ids.push(...mediaIdsFromMarkdown(section.markdown ?? ""));
  }
  return ids;
}

export function presentAdminArticleList(row: {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  isPublished: boolean;
  isAbout?: boolean;
  publishedAt: Date | null;
  sortOrder: number;
  updatedAt: Date;
  cover: MediaRow | null;
  _count: { sections: number; products: number };
}) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    isPublished: row.isPublished,
    isAbout: row.isAbout ?? false,
    publishedAt: row.publishedAt,
    sortOrder: row.sortOrder,
    updatedAt: row.updatedAt,
    ...coverFields(row.cover),
    sectionCount: row._count.sections,
    relatedCount: row._count.products,
  };
}

export function presentAdminArticle(row: {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  isPublished: boolean;
  isAbout?: boolean;
  publishedAt: Date | null;
  sortOrder: number;
  cover: MediaRow | null;
  gallery: GalleryJoin[];
  sections: {
    id: string;
    layout: "SINGLE" | "SPLIT";
    markdown: string;
    mediaSide: "START" | "END";
    mediaShare: number;
    media: MediaRow | null;
  }[];
  products: { product: { id: string; name: string; slug: string } }[];
}) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    isPublished: row.isPublished,
    isAbout: row.isAbout ?? false,
    publishedAt: row.publishedAt,
    sortOrder: row.sortOrder,
    coverMediaId: row.cover?.id ?? null,
    ...coverFields(row.cover),
    library: presentMedia(row.gallery),
    sections: row.sections.map((section) => ({
      id: section.id,
      layout: section.layout,
      markdown: section.markdown,
      media: presentMediaItem(section.media),
      mediaSide: section.mediaSide,
      mediaShare: section.mediaShare,
    })),
    relatedProducts: row.products.map((join) => join.product),
  };
}

export function presentPublicArticleCard(row: {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: Date | null;
  isAbout?: boolean;
  cover: MediaRow | null;
}) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    publishedAt: row.publishedAt,
    isAbout: Boolean(row.isAbout),
    ...coverFields(row.cover),
  };
}

export function presentPublicArticle(
  row: {
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    publishedAt: Date | null;
    isAbout?: boolean;
    cover: MediaRow | null;
    gallery: GalleryJoin[];
    sections: {
      id: string;
      layout: "SINGLE" | "SPLIT";
      markdown: string;
      mediaSide: "START" | "END";
      mediaShare: number;
      media: MediaRow | null;
    }[];
    products: { product: ProductRecord }[];
  },
  promos: PromoRow[],
) {
  return {
    ...presentPublicArticleCard(row),
    library: presentMedia(row.gallery),
    sections: row.sections.map((section) => ({
      id: section.id,
      layout: section.layout,
      markdown: section.markdown,
      media: presentMediaItem(section.media),
      mediaSide: section.mediaSide,
      mediaShare: section.mediaShare,
    })),
    relatedProducts: row.products
      .filter((join) => join.product.isActive)
      .map((join) => presentProduct(join.product, promos)),
  };
}

export async function writeArticle(tx: Tx, dto: UpsertArticleInput, existingId?: string) {
  const productIds = dedupe(dto.productIds);
  const issues: FieldIssue[] = [];
  const slugIssue = await duplicateSlugIssue(
    (slug) => tx.article.findUnique({ where: { slug }, select: { id: true } }),
    dto.slug,
    existingId,
  );
  if (slugIssue) issues.push(slugIssue);
  if (productIds.length) {
    const found = await tx.product.count({ where: { id: { in: productIds } } });
    if (found !== productIds.length) issues.push({ field: "productIds", message: "یکی از کالاها پیدا نشد" });
  }

  const mediaIds = collectMediaIds(dto);
  if (mediaIds.length) {
    const found = await tx.media.count({ where: { id: { in: [...new Set(mediaIds)] } } });
    if (found !== new Set(mediaIds).size) issues.push({ field: "mediaIds", message: "یکی از پرونده‌های رسانه پیدا نشد" });
  }
  assertIssues(issues);

  const existing = existingId
    ? await tx.article.findUnique({ where: { id: existingId }, select: { publishedAt: true } })
    : null;
  if (existingId && !existing) throw new NotFoundException("مقاله پیدا نشد");

  let publishedAt = existing?.publishedAt ?? null;
  if (dto.isPublished && !publishedAt) publishedAt = new Date();

  const data = {
    slug: dto.slug,
    title: dto.title,
    excerpt: dto.excerpt ?? "",
    isPublished: dto.isPublished,
    isAbout: dto.isAbout,
    sortOrder: dto.sortOrder,
    publishedAt,
    cover: dto.coverMediaId
      ? { connect: { id: dto.coverMediaId } }
      : existingId
        ? { disconnect: true }
        : undefined,
  } satisfies Prisma.ArticleCreateInput | Prisma.ArticleUpdateInput;

  const article = existingId
    ? await tx.article.update({ where: { id: existingId }, data })
    : await tx.article.create({ data: data as Prisma.ArticleCreateInput });

  if (dto.isAbout) {
    await tx.article.updateMany({
      where: { isAbout: true, id: { not: article.id } },
      data: { isAbout: false },
    });
  }

  await tx.articleSection.deleteMany({ where: { articleId: article.id } });
  if (dto.sections.length) {
    await tx.articleSection.createMany({
      data: dto.sections.map((section, sortOrder) => ({
        articleId: article.id,
        sortOrder,
        layout: section.layout,
        markdown: section.markdown ?? "",
        mediaId: section.layout === "SPLIT" ? section.mediaId ?? null : null,
        mediaSide: section.mediaSide ?? "START",
        mediaShare: section.mediaShare ?? 50,
      })),
    });
  }

  await syncGallery(tx, { articleId: article.id }, collectMediaIds(dto));

  await tx.articleProduct.deleteMany({ where: { articleId: article.id } });
  if (productIds.length) {
    await tx.articleProduct.createMany({
      data: productIds.map((productId, sortOrder) => ({
        articleId: article.id,
        productId,
        sortOrder,
      })),
    });
  }

  return tx.article.findUniqueOrThrow({ where: { id: article.id }, include: articleAdminInclude });
}
