import { toLatinDigits } from "./format";

export type PromoInput = {
  title: string;
  percent?: number | null;
  amountToman?: number | null;
};

export function applyDiscount(baseToman: number, discountPercent?: number | null): number {
  if (!discountPercent || discountPercent <= 0) return baseToman;
  return Math.max(0, Math.round(baseToman * (1 - discountPercent / 100)));
}

export function applyPromotion(price: number, promo: PromoInput): number {
  if (promo.percent && promo.percent > 0) {
    return Math.max(0, Math.round(price * (1 - promo.percent / 100)));
  }
  if (promo.amountToman && promo.amountToman > 0) {
    return Math.max(0, price - promo.amountToman);
  }
  return price;
}

export function computeSellPrice(input: {
  baseToman: number;
  discountPercent?: number | null;
  promotions?: PromoInput[];
}): {
  afterDiscount: number;
  priceToman: number;
  compareAtToman: number | null;
  promotion: PromoInput | null;
} {
  const afterDiscount = applyDiscount(input.baseToman, input.discountPercent);
  let priceToman = afterDiscount;
  let promotion: PromoInput | null = null;
  for (const promo of input.promotions ?? []) {
    const next = applyPromotion(afterDiscount, promo);
    if (next < priceToman) {
      priceToman = next;
      promotion = promo;
    }
  }
  return {
    afterDiscount,
    priceToman,
    compareAtToman: input.baseToman > priceToman ? input.baseToman : null,
    promotion,
  };
}

export function isPromotionLive(
  promo: { isActive: boolean; startsAt?: Date | string | null; endsAt?: Date | string | null },
  now = new Date(),
): boolean {
  if (!promo.isActive) return false;
  if (promo.startsAt && new Date(promo.startsAt) > now) return false;
  if (promo.endsAt && new Date(promo.endsAt) < now) return false;
  return true;
}

export type DiscountCodeRule = {
  percent?: number | null;
  amountToman?: number | null;
  maxDiscountToman?: number | null;
};

/** Toman taken off the items subtotal; never more than the subtotal itself. */
export function computeCodeDiscount(subtotalToman: number, rule: DiscountCodeRule): number {
  let discount = 0;
  if (rule.percent && rule.percent > 0) {
    discount = Math.round((subtotalToman * rule.percent) / 100);
    if (rule.maxDiscountToman && rule.maxDiscountToman > 0) discount = Math.min(discount, rule.maxDiscountToman);
  } else if (rule.amountToman && rule.amountToman > 0) {
    discount = rule.amountToman;
  }
  return Math.max(0, Math.min(discount, subtotalToman));
}

/** Codes are matched case-insensitively and may be typed with Persian digits. */
export function normalizeDiscountCode(value: string): string {
  return toLatinDigits(value).trim().toUpperCase();
}
