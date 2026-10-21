import { formatNumberFa } from "@magic-cottage/shared";

type Props = {
  toman: number;
  compareAt?: number | null;
  size?: "sm" | "md" | "lg";
  /** When true, show «رایگان» instead of «۰ تومان». */
  zeroAsFree?: boolean;
};

export function Price({ toman, compareAt, size = "md", zeroAsFree }: Props) {
  if (zeroAsFree && toman === 0) {
    return (
      <span className={`price price--${size}`}>
        <span className="price-main">
          <b>رایگان</b>
        </span>
      </span>
    );
  }

  const hasDiscount = Boolean(compareAt && compareAt > toman);

  return (
    <span className={`price price--${size}`}>
      <span className="price-main">
        <b>{formatNumberFa(toman)}</b>
        <small>تومان</small>
      </span>
      {hasDiscount ? (
        <s className="price-was">
          {formatNumberFa(compareAt!)}
          <span className="sr-only"> تومان (قیمت پیشین)</span>
        </s>
      ) : null}
    </span>
  );
}

export function discountPercent(toman: number, compareAt?: number | null) {
  if (!compareAt || compareAt <= toman) return 0;
  return Math.round((1 - toman / compareAt) * 100);
}
