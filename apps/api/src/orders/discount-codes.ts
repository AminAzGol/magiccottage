import { BadRequestException } from "@nestjs/common";
import { computeCodeDiscount, formatToman, isPromotionLive } from "@magic-cottage/shared";
import type { DiscountCode, Prisma, PrismaClient } from "../generated/prisma/client.js";

type Db = PrismaClient | Prisma.TransactionClient;

export type AppliedDiscount = {
  discountCodeId: string | null;
  discountCode: string | null;
  discountToman: number;
};

export const NO_DISCOUNT: AppliedDiscount = { discountCodeId: null, discountCode: null, discountToman: 0 };

/** Why a shopper can't use this code on this subtotal right now, or null when it applies. */
export function discountCodeProblem(code: DiscountCode, subtotalToman: number, now = new Date()): string | null {
  if (!isPromotionLive(code, now)) {
    return code.startsAt && code.startsAt > now ? "این کد تخفیف هنوز فعال نشده" : "این کد تخفیف منقضی شده است";
  }
  if (code.maxUses != null && code.usedCount >= code.maxUses) return "ظرفیت این کد تخفیف تمام شده است";
  if (code.minSubtotalToman && subtotalToman < code.minSubtotalToman) {
    return `این کد برای خرید از ${formatToman(code.minSubtotalToman)} به بالا است`;
  }
  return null;
}

/** Validates a shopper's code against the items subtotal and prices it; throws a shopper-facing error otherwise. */
export async function applyDiscountCode(db: Db, rawCode: string | undefined, subtotalToman: number): Promise<AppliedDiscount> {
  if (!rawCode) return NO_DISCOUNT;
  const code = await db.discountCode.findUnique({ where: { code: rawCode } });
  if (!code) throw new BadRequestException("کد تخفیف معتبر نیست");
  const problem = discountCodeProblem(code, subtotalToman);
  if (problem) throw new BadRequestException(problem);
  return {
    discountCodeId: code.id,
    discountCode: code.code,
    discountToman: computeCodeDiscount(subtotalToman, code),
  };
}

/**
 * Reprices an order's existing code after admins change its items. The order already earned the code,
 * so limits and dates are not checked again; a deleted code keeps its last amount, capped at the subtotal.
 */
export async function repriceOrderDiscount(
  db: Db,
  order: { discountCodeId: string | null; discountCode: string | null; discountToman: number },
  subtotalToman: number,
): Promise<AppliedDiscount> {
  if (!order.discountCode) return NO_DISCOUNT;
  const code = order.discountCodeId
    ? await db.discountCode.findUnique({ where: { id: order.discountCodeId } })
    : null;
  return {
    discountCodeId: order.discountCodeId,
    discountCode: order.discountCode,
    discountToman: code
      ? computeCodeDiscount(subtotalToman, code)
      : Math.min(order.discountToman, Math.max(0, subtotalToman)),
  };
}
