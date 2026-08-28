import { Link } from "react-router";
import { formatNumberFa, formatToman } from "@magic-cottage/shared";
import { BotanicalFrame } from "./BotanicalFrame";
import { useCart } from "../lib/cart";
import type { ProductCard } from "../lib/types";

type Props = {
  product: ProductCard;
  variant?: "grid" | "full";
  showCartButton?: boolean;
};

export function ItemCard({ product, variant = "grid", showCartButton = variant === "grid" }: Props) {
  const add = useCart((s) => s.add);
  const art = product.images[0];
  const compact = variant === "grid";
  const Tag = variant === "grid" ? Link : "article";
  const tagProps = variant === "grid" ? { to: `/product/${product.slug}` } : {};

  return (
    <Tag
      {...(tagProps as object)}
      className={`item-card item-card--${variant}${compact ? " item-card--compact" : ""}`}
      aria-label={product.name}
    >
      <BotanicalFrame />
      <header className="card-header">
        <p className="eyebrow">{product.collectionLine}</p>
        {variant === "full" ? <h1>{product.name}</h1> : <h2>{product.name}</h2>}
        <div className="title-flourish" aria-hidden="true">
          <span />
          <b>✦</b>
          <span />
        </div>
        <p className="item-type">{product.subtitle}</p>
      </header>
      <section className="item-portrait" aria-label="تصویر کالا">
        {art ? (
          <img className="portrait-art" src={art.url} alt={art.alt || product.name} />
        ) : (
          <div className="portrait-art" />
        )}
      </section>
      <section className="card-copy">
        <p className="description">
          <span className="lore-mark" aria-hidden="true">
            ✦
          </span>
          {product.description}
        </p>
        <div className="details">
          <div>
            <span className="detail-label">خاستگاه</span>
            <strong>{product.origin}</strong>
          </div>
          <div>
            <span className="detail-label">خاصیت</span>
            <strong>{product.property}</strong>
          </div>
          <div>
            <span className="detail-label">وزن</span>
            <strong>{formatNumberFa(product.weightGram)} گرم</strong>
          </div>
        </div>
        <p className="item-price">
          {formatToman(product.priceToman)}
          {product.compareAtToman ? <s>{formatToman(product.compareAtToman)}</s> : null}
        </p>
        {showCartButton ? (
          <div className="card-actions">
            <button
              type="button"
              className="wax-seal"
              disabled={product.stock < 1}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                add(product.id);
              }}
            >
              {product.stock < 1 ? "ناموجود" : "افزودن به سبد"}
            </button>
          </div>
        ) : null}
      </section>
      <footer className="card-footer">
        <span aria-hidden="true">☾</span>
        <p>شمارهٔ کاتالوگ {product.catalogNo}</p>
        <span aria-hidden="true">☽</span>
      </footer>
    </Tag>
  );
}
