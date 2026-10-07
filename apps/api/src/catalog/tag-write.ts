import { NotFoundException } from "@nestjs/common";
import type { UpsertTagInput } from "@magic-cottage/shared";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import { assertIssues, duplicateNameIssue, duplicateSlugIssue, type FieldIssue } from "./validation";

type Tx = PrismaClient | Prisma.TransactionClient;

export async function writeTag(tx: Tx, dto: UpsertTagInput, existingId?: string) {
  if (existingId) {
    const existing = await tx.tag.findUnique({ where: { id: existingId }, select: { id: true } });
    if (!existing) throw new NotFoundException("برچسب پیدا نشد");
  }

  const issues: FieldIssue[] = [];
  const slugIssue = await duplicateSlugIssue(
    (slug) => tx.tag.findUnique({ where: { slug }, select: { id: true } }),
    dto.slug,
    existingId,
  );
  if (slugIssue) issues.push(slugIssue);
  const nameIssue = await duplicateNameIssue(
    (name) => tx.tag.findFirst({ where: { name }, select: { id: true } }),
    dto.name,
    existingId,
  );
  if (nameIssue) issues.push(nameIssue);
  assertIssues(issues);

  return existingId
    ? tx.tag.update({ where: { id: existingId }, data: dto })
    : tx.tag.create({ data: dto });
}
