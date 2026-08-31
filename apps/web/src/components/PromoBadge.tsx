import type { PromoBadge as PromoBadgeType } from "../lib/types";

export function PromoBadge({ promo, className = "" }: { promo: PromoBadgeType; className?: string }) {
  return (
    <p className={`hero-promo tile-promo ${className}`.trim()}>
      <span className="hero-promo-spark" aria-hidden="true">
        ✦
      </span>
      {promo.title}
      <span className="hero-promo-spark" aria-hidden="true">
        ✦
      </span>
    </p>
  );
}
