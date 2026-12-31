import { NotFoundException } from "@nestjs/common";
import { normalizeSlug, productInventoryIssues, type UpsertProductInput } from "@magic-cottage/shared";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { galleryInclude, syncGallery } from "./media";
import {
  assertIssues,
  dedupe,
  duplicateSlugIssue,
  missingIdsIssue,
  validationError,
  type FieldIssue,
} from "./validation";
import { inferPrimaryShelfId, productTaxonomyIssues } from "./taxonomy";

type Tx = PrismaClient | Prisma.TransactionClient;

export const productWriteInclude = {
  origin: true,
  shelves: true,
  primaryShelf: true,
  subcategory: true,
  themes: true,
  collections: true,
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

function tagSlugBase(name: string) {
  const slug = normalizeSlug(name).slice(0, 80).replace(/-+$/g, "");
  return slug || "tag";
}

async function uniqueTagSlug(tx: Tx, name: string) {
  const base = tagSlugBase(name);
  let slug = base;
  let n = 1;
  while (await tx.tag.findUnique({ where: { slug } })) {
    n += 1;
    const suffix = `-${n}`;
    slug = `${base.slice(0, 80 - suffix.length)}${suffix}`;
  }
  return slug;
}

async function resolveTagIds(tx: Tx, dto: UpsertProductInput) {
  if (dto.tagNames) {
    const ids: string[] = [];
    for (const name of dto.tagNames) {
      const existing = await tx.tag.findFirst({ where: { name } });
      if (existing) {
        ids.push(existing.id);
        continue;
      }
      const created = await tx.tag.create({ data: { name, slug: await uniqueTagSlug(tx, name) } });
      ids.push(created.id);
    }
    return ids;
  }
  return dto.tagIds;
}

async function imageMedia(tx: Tx, mediaId: string | null | undefined, path: string) {
  if (!mediaId) return { mediaId: null, imageUrl: null as string | null };
  const media = await tx.media.findUnique({ where: { id: mediaId } });
  if (!media) validationError([{ field: "mediaId", path, message: "رسانه پیدا نشد" }]);
  if (media.kind !== "IMAGE") validationError([{ field: "mediaId", path, message: "فقط تصویر می‌پذیرد" }]);
  return { mediaId: media.id, imageUrl: media.url };
}

async function imageIssues(tx: Tx, ids: { id: string; path: string }[]) {
  const unique = dedupe(ids.map((item) => item.id));
  if (!unique.length) return [];
  const rows = await tx.media.findMany({ where: { id: { in: unique } }, select: { id: true, kind: true } });
  const byId = new Map(rows.map((row) => [row.id, row.kind]));
  const issues: FieldIssue[] = [];
  for (const item of ids) {
    const kind = byId.get(item.id);
    if (!kind) issues.push({ field: "mediaId", path: item.path, message: "رسانه پیدا نشد" });
    else if (kind !== "IMAGE") issues.push({ field: "mediaId", path: item.path, message: "فقط تصویر می‌پذیرد" });
  }
  return issues;
}

export async function writeProduct(tx: Tx, dto: UpsertProductInput, existingId?: string) {
  if (existingId) {
    const existing = await tx.product.findUnique({ where: { id: existingId }, select: { id: true } });
    if (!existing) throw new NotFoundException("کالا پیدا نشد");
  }

  let shelfIds = dedupe(dto.shelfIds);
  const collectionIds = dedupe(dto.collectionIds);
  const themeIds = dto.themeIds ? dedupe(dto.themeIds) : undefined;
  const issues: FieldIssue[] = productInventoryIssues(dto).map((issue) => ({
    field: issue.path.split(".").filter((part) => !/^\d+$/.test(part)).pop() ?? issue.path,
    path: issue.path,
    message: issue.message,
  }));
  const slugIssue = await duplicateSlugIssue(
    (slug) => tx.product.findUnique({ where: { slug }, select: { id: true } }),
    dto.slug,
    existingId,
  );
  if (slugIssue) issues.push(slugIssue);
  const shelfIssue = await missingIdsIssue(
    (ids) => tx.shelf.count({ where: { id: { in: ids } } }),
    shelfIds,
    "shelfIds",
    "یکی از قفسه‌ها پیدا نشد",
  );
  if (shelfIssue) issues.push(shelfIssue);
  const collectionIssue = await missingIdsIssue(
    (ids) => tx.collection.count({ where: { id: { in: ids } } }),
    collectionIds,
    "collectionIds",
    "یکی از مجموعه‌ها پیدا نشد",
  );
  if (collectionIssue) issues.push(collectionIssue);

  const shelfRows = shelfIds.length
    ? await tx.shelf.findMany({
        where: { id: { in: shelfIds } },
        select: { id: true, kind: true, parentId: true },
      })
    : [];
  let primaryShelfId = dto.primaryShelfId === undefined ? inferPrimaryShelfId(shelfRows) : dto.primaryShelfId;
  const subcategoryId = dto.subcategoryId === undefined ? null : dto.subcategoryId;
  if (!primaryShelfId && subcategoryId) {
    const sub = await tx.shelf.findUnique({ where: { id: subcategoryId }, select: { parentId: true } });
    primaryShelfId = sub?.parentId ?? null;
  }
  if (primaryShelfId && !shelfIds.includes(primaryShelfId)) shelfIds = [...shelfIds, primaryShelfId];
  if (subcategoryId && !shelfIds.includes(subcategoryId)) shelfIds = [...shelfIds, subcategoryId];
  issues.push(
    ...(await productTaxonomyIssues(tx, {
      primaryShelfId,
      subcategoryId,
      themeIds,
      isActive: dto.isActive,
    })),
  );
  if (!dto.tagNames && dto.tagIds?.length) {
    const tagIssue = await missingIdsIssue(
      (ids) => tx.tag.count({ where: { id: { in: ids } } }),
      dto.tagIds,
      "tagIds",
      "یکی از برچسب‌ها پیدا نشد",
    );
    if (tagIssue) issues.push(tagIssue);
  }
  const galleryIssue = await missingIdsIssue(
    (ids) => tx.media.count({ where: { id: { in: ids } } }),
    dto.mediaIds,
    "mediaIds",
    "یکی از پرونده‌های رسانه پیدا نشد",
  );
  if (galleryIssue) issues.push(galleryIssue);
  if (dto.kind === "STANDARD") {
    issues.push(
      ...(await imageIssues(
        tx,
        (dto.skus ?? []).flatMap((sku, index) => (sku.mediaId ? [{ id: sku.mediaId, path: `skus.${index}.mediaId` }] : [])),
      )),
    );
  }
  if (dto.kind === "VARIANT") {
    issues.push(
      ...(await imageIssues(
        tx,
        (dto.pieces ?? []).flatMap((piece, index) => (piece.mediaId ? [{ id: piece.mediaId, path: `pieces.${index}.mediaId` }] : [])),
      )),
    );
  }
  assertIssues(issues);

  const resolvedTags = await resolveTagIds(tx, dto);
  const tagIds = resolvedTags ? dedupe(resolvedTags) : undefined;

  const data = {
    slug: dto.slug,
    name: dto.name,
    subtitle: dto.subtitle,
    description: dto.description,
    origin: await originConnect(tx, dto.origin),
    property: dto.property,
    weightGram: dto.weightGram,
    lengthCm: dto.lengthCm ?? null,
    widthCm: dto.widthCm ?? null,
    heightCm: dto.heightCm ?? null,
    priceToman: dto.priceToman,
    discountPercent: dto.discountPercent ?? null,
    kind: dto.kind,
    uniqueAvailable: dto.kind === "UNIQUE" ? dto.uniqueAvailable : true,
    isFeatured: dto.isFeatured,
    isActive: dto.isActive,
    craftStyle: dto.craftStyle === undefined ? undefined : dto.craftStyle,
    primaryShelf: primaryShelfId ? { connect: { id: primaryShelfId } } : existingId ? { disconnect: true } : undefined,
    subcategory: subcategoryId ? { connect: { id: subcategoryId } } : existingId ? { disconnect: true } : undefined,
    themes: themeIds
      ? existingId
        ? { set: themeIds.map((id) => ({ id })) }
        : themeIds.length
          ? { connect: themeIds.map((id) => ({ id })) }
          : undefined
      : undefined,
    shelves: existingId
      ? { set: shelfIds.map((id) => ({ id })) }
      : shelfIds.length
        ? { connect: shelfIds.map((id) => ({ id })) }
        : undefined,
    collections: existingId
      ? { set: collectionIds.map((id) => ({ id })) }
      : collectionIds.length
        ? { connect: collectionIds.map((id) => ({ id })) }
        : undefined,
    tags: tagIds
      ? existingId
        ? { set: tagIds.map((id) => ({ id })) }
        : { connect: tagIds.map((id) => ({ id })) }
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
      const image = await imageMedia(tx, sku.mediaId, "mediaId");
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
    for (const [index, piece] of pieces.entries()) {
      const image = await imageMedia(tx, piece.mediaId, `pieces.${index}.mediaId`);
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
