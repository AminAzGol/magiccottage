import { BadRequestException } from "@nestjs/common";
import type { UpsertProductInput } from "@magic-cottage/shared";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { galleryInclude, syncGallery } from "./media";

type Tx = PrismaClient | Prisma.TransactionClient;

const productWriteInclude = {
  origin: true,
  shelf: true,
  collection: true,
  gallery: galleryInclude,
  tags: true,
  options: { include: { values: true }, orderBy: { sortOrder: "asc" as const } },
  skus: { include: { optionValues: true, media: true } },
  pieces: { include: { media: true }, orderBy: { sortOrder: "asc" as const } },
};

async function originConnect(tx: Tx, name: string) {
  const origin = await tx.origin.upsert({
    where: { name },
    create: { name },
    update: {},
  });
  return { connect: { id: origin.id } };
}

async function imageMedia(tx: Tx, mediaId: string | null | undefined) {
  if (!mediaId) return { mediaId: null, imageUrl: null as string | null };
  const media = await tx.media.findUnique({ where: { id: mediaId } });
  if (!media) throw new BadRequestException("رسانه پیدا نشد");
  if (media.kind !== "IMAGE") throw new BadRequestException("گونه فقط تصویر می‌پذیرد");
  return { mediaId: media.id, imageUrl: media.url };
}

export async function writeProduct(tx: Tx, dto: UpsertProductInput, existingId?: string) {
  if (dto.collectionId) {
    const collection = await tx.collection.findUnique({ where: { id: dto.collectionId } });
    if (!collection) throw new BadRequestException("مجموعه پیدا نشد");
    if (collection.shelfId !== dto.shelfId) {
      throw new BadRequestException("کالا و مجموعه باید در یک قفسه باشند");
    }
  }

  const data = {
    slug: dto.slug,
    name: dto.name,
    subtitle: dto.subtitle,
    description: dto.description,
    origin: await originConnect(tx, dto.origin),
    property: dto.property,
    weightGram: dto.weightGram,
    priceToman: dto.priceToman,
    discountPercent: dto.discountPercent ?? null,
    kind: dto.kind,
    uniqueAvailable: dto.kind === "UNIQUE" ? dto.uniqueAvailable : true,
    isFeatured: dto.isFeatured,
    isActive: dto.isActive,
    shelf: { connect: { id: dto.shelfId } },
    collection: dto.collectionId
      ? { connect: { id: dto.collectionId } }
      : existingId
        ? { disconnect: true }
        : undefined,
    tags: dto.tagIds
      ? existingId
        ? { set: dto.tagIds.map((id) => ({ id })) }
        : { connect: dto.tagIds.map((id) => ({ id })) }
      : undefined,
  } satisfies Prisma.ProductCreateInput | Prisma.ProductUpdateInput;

  const product = existingId
    ? await tx.product.update({ where: { id: existingId }, data })
    : await tx.product.create({ data: data as Prisma.ProductCreateInput });

  await tx.productSku.deleteMany({ where: { productId: product.id } });
  await tx.productOption.deleteMany({ where: { productId: product.id } });
  await tx.productPiece.deleteMany({ where: { productId: product.id } });

  if (dto.kind === "STANDARD") {
    const options = dto.options ?? [];
    const valueIds = new Map<string, string>();
    for (const [optionIndex, option] of options.entries()) {
      const created = await tx.productOption.create({
        data: {
          productId: product.id,
          name: option.name,
          sortOrder: optionIndex,
          values: {
            create: option.values.map((label, valueIndex) => ({
              label,
              sortOrder: valueIndex,
            })),
          },
        },
        include: { values: true },
      });
      for (const value of created.values) {
        valueIds.set(`${option.name}:${value.label}`, value.id);
      }
    }

    const skus = dto.skus?.length
      ? dto.skus
      : [{ values: [] as string[], stock: dto.stock ?? 0, isDefault: true, mediaId: null }];

    const defaults = skus.filter((sku) => sku.isDefault);
    if (skus.length && defaults.length !== 1) {
      skus[0].isDefault = true;
      for (let i = 1; i < skus.length; i++) skus[i].isDefault = false;
    }

    for (const sku of skus) {
      const connect = sku.values
        .map((label, index) => {
          const option = options[index];
          if (!option) return null;
          return valueIds.get(`${option.name}:${label}`);
        })
        .filter((id): id is string => Boolean(id));
      const image = await imageMedia(tx, sku.mediaId);
      await tx.productSku.create({
        data: {
          productId: product.id,
          stock: sku.stock,
          isDefault: sku.isDefault,
          mediaId: image.mediaId,
          optionValues: connect.length ? { connect: connect.map((id) => ({ id })) } : undefined,
        },
      });
    }
  }

  if (dto.kind === "VARIANT") {
    const pieces = dto.pieces ?? [];
    if (!pieces.length) throw new BadRequestException("دست‌کم یک گونه اضافه کنید");
    for (const [index, piece] of pieces.entries()) {
      const image = await imageMedia(tx, piece.mediaId);
      await tx.productPiece.create({
        data: {
          productId: product.id,
          name: piece.name,
          attributes: piece.attributes as Prisma.InputJsonValue | undefined,
          mediaId: image.mediaId,
          imageUrl: image.imageUrl ?? piece.imageUrl ?? null,
          isAvailable: piece.isAvailable,
          sortOrder: index,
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
