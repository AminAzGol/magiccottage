import { NotFoundException } from "@nestjs/common";
import type { UpsertPromotionInput } from "@magic-cottage/shared";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { assertIssues, type FieldIssue } from "./validation";

type Tx = PrismaClient | Prisma.TransactionClient;

export const promotionAdminInclude = { shelf: true, collection: true };

async function promotionIssues(tx: Tx, dto: UpsertPromotionInput): Promise<FieldIssue[]> {
  const issues: FieldIssue[] = [];
  if (dto.startsAt && dto.endsAt && new Date(dto.endsAt).getTime() <= new Date(dto.startsAt).getTime()) {
    issues.push({ field: "endsAt", message: "پایان باید بعد از شروع باشد" });
  }
  if (dto.shelfId) {
    const shelf = await tx.shelf.findUnique({ where: { id: dto.shelfId }, select: { id: true } });
    if (!shelf) issues.push({ field: "shelfId", message: "قفسه پیدا نشد" });
  }
  if (dto.collectionId) {
    const collection = await tx.collection.findUnique({ where: { id: dto.collectionId }, select: { id: true } });
    if (!collection) issues.push({ field: "collectionId", message: "مجموعه پیدا نشد" });
  }
  return issues;
}

export async function writePromotion(tx: Tx, dto: UpsertPromotionInput, existingId?: string) {
  if (existingId) {
    const existing = await tx.promotion.findUnique({ where: { id: existingId }, select: { id: true } });
    if (!existing) throw new NotFoundException("پروموشن پیدا نشد");
  }
  assertIssues(await promotionIssues(tx, dto));

  const data = {
    title: dto.title,
    percent: dto.percent ?? null,
    amountToman: dto.amountToman ?? null,
    startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
    endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
    isActive: dto.isActive,
    shelfId: dto.shelfId ?? null,
    collectionId: dto.collectionId ?? null,
  };
  return existingId
    ? tx.promotion.update({ where: { id: existingId }, data, include: promotionAdminInclude })
    : tx.promotion.create({ data, include: promotionAdminInclude });
}
