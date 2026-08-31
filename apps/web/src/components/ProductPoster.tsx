import { formatNumberFa } from "@magic-cottage/shared";
import { BotanicalFrame } from "./BotanicalFrame";
import { ShopImage } from "./ShopImage";
import type { ProductCard } from "../lib/types";

/**
 * The full ornamental "collector card". It is deliberately art-forward: the long
 * description and buying controls live outside so the portrait keeps a fixed,
 * generous share of the card on every screen.
 */
export function ProductPoster({ product, imageIndex = 0 }: { product: ProductCard; imageIndex?: number }) {
  const art = product.images[imageIndex] ?? product.images[0];

  return (
    <article className="poster">
      <BotanicalFrame />
      <header className="poster-header">
        <p className="eyebrow">{product.collection?.name ?? product.shelf?.name ?? ""}</p>
        <h1>{product.name}</h1>
        <div className="title-flourish" aria-hidden="true">
          <span />
          <b>✦</b>
          <span />
        </div>
        <p className="item-type">{product.subtitle}</p>
      </header>
      <div className="poster-portrait">
        {art ? (
          <ShopImage
            className="portrait-art"
            src={art.url}
            alt={art.alt || product.name}
            sizes="(min-width: 760px) 460px, 100vw"
            priority
          />
        ) : (
          <span className="portrait-empty" aria-hidden="true">
            ✦
          </span>
        )}
      </div>
      <dl className="poster-specs">
        <div>
          <dt>خاستگاه</dt>
          <dd>{product.origin}</dd>
        </div>
        <div>
          <dt>خاصیت</dt>
          <dd>{product.property}</dd>
        </div>
        <div>
          <dt>وزن</dt>
          <dd>{formatNumberFa(product.weightGram)} گرم</dd>
        </div>
      </dl>
      <footer className="poster-footer">
        <span aria-hidden="true">☾</span>
        <p>شمارهٔ کاتالوگ {product.catalogNo}</p>
        <span aria-hidden="true">☽</span>
      </footer>
    </article>
  );
}
