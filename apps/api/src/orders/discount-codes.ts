import { BadRequestException } from "@nestjs/common";
import { computeCodeDiscount, formatToman, isPromotionLive } from "@magic-cottage/shared";
import type { Prisma } from "../generated/prisma/client.js";

type Db = Prisma.TransactionClient;

export type AppliedDiscount = { discountCodeId: string; discountCode: string; discountToman: number };

const NO_DISCOUNT = { discountCodeId: null, discountCode: null, discountToman: 0 };

/** Checks a shopper's code against the items subtotal without using it up. */
export async function resolveDiscountCode(db: Db, code: string, subtotalToman: number): Promise<AppliedDiscount> {
  const row = await db.discountCode.findUnique({ where: { code } });
  if (!row || !isPromotionLive(row)) {
    throw new BadRequestException("کد تخفیف معتبر نیست یا منقضی شده است");
  }
  if (row.usageLimit !== null && row.usedCount >= row.usageLimit) {
    throw new BadRequestException("ظرفیت استفاده از این کد تخفیف تمام شده است");
  }
  if (subtotalToman < row.minSubtotalToman) {
    throw new BadRequestException(`این کد برای خرید از ${formatToman(row.minSubtotalToman)} به بالا است`);
  }
  return { discountCodeId: row.id, discountCode: row.code, discountToman: computeCodeDiscount(subtotalToman, row) };
}

/** Resolves and takes one use of the code; the conditional update keeps concurrent orders under the limit. */
export async function claimDiscountCode(db: Db, code: string, subtotalToman: number): Promise<AppliedDiscount> {
  const applied = await resolveDiscountCode(db, code, subtotalToman);
  const claimed = await db.$executeRaw`
    UPDATE "DiscountCode" SET "usedCount" = "usedCount" + 1
    WHERE "id" = ${applied.discountCodeId} AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")`;
  if (claimed === 0) throw new BadRequestException("ظرفیت استفاده از این کد تخفیف تمام شده است");
  return applied;
}

export async function releaseDiscountCode(db: Db, discountCodeId: string | null) {
  if (!discountCodeId) return;
  await db.discountCode.updateMany({
    where: { id: discountCodeId, usedCount: { gt: 0 } },
    data: { usedCount: { decrement: 1 } },
  });
}

/** Restoring a cancelled order takes its use back even past the limit: the shopper already had it. */
export async function retakeDiscountCode(db: Db, discountCodeId: string | null) {
  if (!discountCodeId) return;
  await db.discountCode.updateMany({ where: { id: discountCodeId }, data: { usedCount: { increment: 1 } } });
}

/**
 * Admin item edits change the subtotal; the order keeps its code's rule (without re-checking dates or limits).
 * A deleted code keeps the stored amount, capped to the new subtotal.
 */
export async function repriceDiscount(
  db: Db,
  order: { discountCodeId: string | null; discountCode: string | null; discountToman: number },
  subtotalToman: number,
) {
  if (!order.discountCode) return NO_DISCOUNT;
  const row = order.discountCodeId ? await db.discountCode.findUnique({ where: { id: order.discountCodeId } }) : null;
  return {
    discountCodeId: order.discountCodeId,
    discountCode: order.discountCode,
    discountToman: row
      ? computeCodeDiscount(subtotalToman, row)
      : Math.min(order.discountToman, subtotalToman),
  };
}
