import { NotFoundException } from "@nestjs/common";
import type { UpsertCategoryInput } from "@magic-cottage/shared";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { galleryInclude, syncGallery } from "./media";
import { assertIssues, duplicateSlugIssue, missingIdsIssue, type FieldIssue } from "./validation";

type Tx = PrismaClient | Prisma.TransactionClient;

export const shelfAdminInclude = { gallery: galleryInclude };

export async function writeShelf(tx: Tx, dto: UpsertCategoryInput, existingId?: string) {
  const { mediaIds, ...data } = dto;
  if (existingId) {
    const existing = await tx.shelf.findUnique({ where: { id: existingId }, select: { id: true } });
    if (!existing) throw new NotFoundException("قفسه پیدا نشد");
  }

  const issues: FieldIssue[] = [];
  const slugIssue = await duplicateSlugIssue(
    (slug) => tx.shelf.findUnique({ where: { slug }, select: { id: true } }),
    dto.slug,
    existingId,
  );
  if (slugIssue) issues.push(slugIssue);
  const mediaIssue = await missingIdsIssue(
    (ids) => tx.media.count({ where: { id: { in: ids } } }),
    mediaIds,
    "mediaIds",
    "یکی از پرونده‌های رسانه پیدا نشد",
  );
  if (mediaIssue) issues.push(mediaIssue);
  assertIssues(issues);

  const shelf = existingId
    ? await tx.shelf.update({ where: { id: existingId }, data })
    : await tx.shelf.create({ data });
  await syncGallery(tx, { shelfId: shelf.id }, mediaIds);
  return tx.shelf.findUniqueOrThrow({ where: { id: shelf.id }, include: shelfAdminInclude });
}
