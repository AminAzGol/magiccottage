import { NotFoundException } from "@nestjs/common";
import type { UpsertDiscountCodeInput } from "@magic-cottage/shared";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { assertIssues, type FieldIssue } from "./validation";

type Tx = PrismaClient | Prisma.TransactionClient;

async function discountCodeIssues(tx: Tx, dto: UpsertDiscountCodeInput, existingId?: string): Promise<FieldIssue[]> {
  const issues: FieldIssue[] = [];
  if (dto.startsAt && dto.endsAt && new Date(dto.endsAt).getTime() <= new Date(dto.startsAt).getTime()) {
    issues.push({ field: "endsAt", message: "پایان باید بعد از شروع باشد" });
  }
  const taken = await tx.discountCode.findUnique({ where: { code: dto.code }, select: { id: true } });
  if (taken && taken.id !== existingId) issues.push({ field: "code", message: "این کد قبلاً ساخته شده" });
  return issues;
}

export async function writeDiscountCode(tx: Tx, dto: UpsertDiscountCodeInput, existingId?: string) {
  if (existingId) {
    const existing = await tx.discountCode.findUnique({ where: { id: existingId }, select: { id: true } });
    if (!existing) throw new NotFoundException("کد تخفیف پیدا نشد");
  }
  assertIssues(await discountCodeIssues(tx, dto, existingId));

  const data = {
    code: dto.code,
    percent: dto.percent ?? null,
    amountToman: dto.amountToman ?? null,
    minSubtotalToman: dto.minSubtotalToman || null,
    maxUses: dto.maxUses ?? null,
    startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
    endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
    isActive: dto.isActive,
  };
  return existingId
    ? tx.discountCode.update({ where: { id: existingId }, data })
    : tx.discountCode.create({ data });
}
