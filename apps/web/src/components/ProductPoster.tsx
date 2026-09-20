"use client";

import { useState } from "react";
import { formatNumberFa } from "@magic-cottage/shared";
import { BotanicalFrame } from "./BotanicalFrame";
import { MediaFrame, MediaLightbox } from "./MediaGallery";
import { listingMedia } from "../lib/media";
import type { ProductCard } from "../lib/types";

export function ProductPoster({
  product,
  imageIndex = 0,
  media,
}: {
  product: ProductCard;
  imageIndex?: number;
  media?: ReturnType<typeof listingMedia>;
}) {
  const items = media ?? listingMedia(product);
  const art = items[imageIndex] ?? items[0];
  const [lightbox, setLightbox] = useState<number | null>(null);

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
          <MediaFrame
            item={art}
            alt={product.name}
            sizes="(min-width: 760px) 460px, 100vw"
            priority
            className="portrait-art"
            onOpen={() => setLightbox(imageIndex)}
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
        {product.lengthCm && product.widthCm && product.heightCm ? (
          <div>
            <dt>ابعاد</dt>
            <dd>
              {formatNumberFa(product.lengthCm)} × {formatNumberFa(product.widthCm)} ×{" "}
              {formatNumberFa(product.heightCm)} سانتی‌متر
            </dd>
          </div>
        ) : null}
      </dl>
      <footer className="poster-footer">
        <span aria-hidden="true">☾</span>
        <span aria-hidden="true">☽</span>
      </footer>
      {lightbox !== null && items.length ? (
        <MediaLightbox
          items={items}
          index={lightbox}
          alt={product.name}
          onClose={() => setLightbox(null)}
          onIndex={setLightbox}
        />
      ) : null}
    </article>
  );
}
