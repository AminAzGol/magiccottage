import { BadRequestException } from "@nestjs/common";
import type { UpsertProductInput } from "@magic-cottage/shared";
import { createHash } from "crypto";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { galleryInclude, syncGallery } from "./media";

type Tx = PrismaClient | Prisma.TransactionClient;

const productWriteInclude = {
  origin: true,
  shelf: true,
  collection: true,
  gallery: galleryInclude,
  tags: true,
  variants: { include: { media: true }, orderBy: { sortOrder: "asc" as const } },
};

async function originConnect(tx: Tx, name: string) {
  const origin = await tx.origin.upsert({
    where: { name },
    create: { name },
    update: {},
  });
  return { connect: { id: origin.id } };
}

function tagSlugFromName(name: string) {
  const ascii = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (ascii.length >= 2) return ascii.slice(0, 80);
  const hash = createHash("sha256").update(name).digest("hex").slice(0, 10);
  return `tag-${hash}`;
}

async function resolveTagIds(tx: Tx, dto: UpsertProductInput) {
  const ids = new Set(dto.tagIds ?? []);
  for (const name of dto.tagNames ?? []) {
    const slug = tagSlugFromName(name);
    const tag = await tx.tag.upsert({
      where: { slug },
      create: { slug, name: name.trim() },
      update: { name: name.trim() },
    });
    ids.add(tag.id);
  }
  return [...ids];
}

async function imageMedia(tx: Tx, mediaId: string | null | undefined) {
  if (!mediaId) return null;
  const media = await tx.media.findUnique({ where: { id: mediaId } });
  if (!media) throw new BadRequestException("رسانه پیدا نشد");
  if (media.kind !== "IMAGE") throw new BadRequestException("گونه فقط تصویر می‌پذیرد");
  return media.id;
}

export async function writeProduct(tx: Tx, dto: UpsertProductInput, existingId?: string) {
  if (dto.collectionId) {
    const collection = await tx.collection.findUnique({ where: { id: dto.collectionId } });
    if (!collection) throw new BadRequestException("مجموعه پیدا نشد");
    if (collection.shelfId !== dto.shelfId) {
      throw new BadRequestException("کالا و مجموعه باید در یک قفسه باشند");
    }
  }

  const tagIds = await resolveTagIds(tx, dto);
  const salePrice =
    dto.salePriceToman != null && dto.salePriceToman > 0 && dto.salePriceToman < dto.priceToman
      ? dto.salePriceToman
      : null;

  const data = {
    slug: dto.slug,
    name: dto.name,
    subtitle: dto.subtitle,
    description: dto.description,
    origin: await originConnect(tx, dto.origin),
    property: dto.property,
    weightGram: dto.weightGram,
    priceToman: dto.priceToman,
    salePriceToman: salePrice,
    status: dto.status,
    skuCode: dto.skuCode?.trim() || null,
    stock: dto.hasVariants ? 0 : dto.stock,
    lowStockThreshold: dto.lowStockThreshold,
    hasVariants: dto.hasVariants,
    lengthCm: dto.lengthCm ?? null,
    widthCm: dto.widthCm ?? null,
    heightCm: dto.heightCm ?? null,
    isFeatured: dto.isFeatured,
    shelf: { connect: { id: dto.shelfId } },
    collection: dto.collectionId
      ? { connect: { id: dto.collectionId } }
      : existingId
        ? { disconnect: true }
        : undefined,
    tags: tagIds.length
      ? existingId
        ? { set: tagIds.map((id) => ({ id })) }
        : { connect: tagIds.map((id) => ({ id })) }
      : existingId
        ? { set: [] }
        : undefined,
  } satisfies Prisma.ProductCreateInput | Prisma.ProductUpdateInput;

  const product = existingId
    ? await tx.product.update({ where: { id: existingId }, data })
    : await tx.product.create({ data: data as Prisma.ProductCreateInput });

  await tx.productVariant.deleteMany({ where: { productId: product.id } });

  if (dto.hasVariants) {
    const variants = dto.variants ?? [];
    if (!variants.length) throw new BadRequestException("حداقل یک تنوع برای محصول چندتنوعی لازم است");
    for (const [index, variant] of variants.entries()) {
      const mediaId = await imageMedia(tx, variant.mediaId);
      await tx.productVariant.create({
        data: {
          ...(variant.id ? { id: variant.id } : {}),
          productId: product.id,
          label: variant.label,
          colorHex: variant.colorHex ?? null,
          skuCode: variant.skuCode?.trim() || null,
          stock: variant.stock,
          priceToman: variant.priceToman ?? null,
          isActive: variant.isActive,
          sortOrder: index,
          mediaId,
        },
      });
    }
  }

  await syncGallery(tx, { productId: product.id }, dto.mediaIds);

  return tx.product.findUniqueOrThrow({
    where: { id: product.id },
    include: productWriteInclude,
  });
}

export { productWriteInclude };
