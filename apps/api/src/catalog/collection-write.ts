import { NotFoundException } from "@nestjs/common";
import type { UpsertCollectionInput } from "@magic-cottage/shared";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { galleryInclude, syncGallery } from "./media";
import { assertIssues, dedupe, duplicateSlugIssue, missingIdsIssue, type FieldIssue } from "./validation";

type Tx = PrismaClient | Prisma.TransactionClient;

export const collectionAdminInclude = {
  shelf: true,
  gallery: galleryInclude,
  products: { select: { id: true, name: true } },
};

export async function writeCollection(tx: Tx, dto: UpsertCollectionInput, existingId?: string) {
  const { productIds, mediaIds, ...data } = dto;
  if (existingId) {
    const existing = await tx.collection.findUnique({ where: { id: existingId }, select: { id: true } });
    if (!existing) throw new NotFoundException("مجموعه پیدا نشد");
  }
  const uniqueProductIds = productIds ? dedupe(productIds) : undefined;

  const issues: FieldIssue[] = [];
  const slugIssue = await duplicateSlugIssue(
    (slug) => tx.collection.findUnique({ where: { slug }, select: { id: true } }),
    dto.slug,
    existingId,
  );
  if (slugIssue) issues.push(slugIssue);
  const shelf = await tx.shelf.findUnique({ where: { id: dto.shelfId }, select: { id: true } });
  if (!shelf) issues.push({ field: "shelfId", message: "قفسه پیدا نشد" });
  const productIssue = await missingIdsIssue(
    (ids) => tx.product.count({ where: { id: { in: ids } } }),
    uniqueProductIds,
    "productIds",
    "یکی از کالاها پیدا نشد",
  );
  if (productIssue) issues.push(productIssue);
  const mediaIssue = await missingIdsIssue(
    (ids) => tx.media.count({ where: { id: { in: ids } } }),
    mediaIds,
    "mediaIds",
    "یکی از پرونده‌های رسانه پیدا نشد",
  );
  if (mediaIssue) issues.push(mediaIssue);
  assertIssues(issues);

  const products = uniqueProductIds?.map((id) => ({ id }));
  const collection = existingId
    ? await tx.collection.update({
        where: { id: existingId },
        data: { ...data, products: products ? { set: products } : undefined },
      })
    : await tx.collection.create({
        data: { ...data, products: products?.length ? { connect: products } : undefined },
      });
  await syncGallery(tx, { collectionId: collection.id }, mediaIds);
  return tx.collection.findUniqueOrThrow({ where: { id: collection.id }, include: collectionAdminInclude });
}
