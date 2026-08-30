import { formatNumberFa } from "@magic-cottage/shared";

type Props = {
  toman: number;
  compareAt?: number | null;
  size?: "sm" | "md" | "lg";
};

export function Price({ toman, compareAt, size = "md" }: Props) {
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
