"use client";

import { useLayoutEffect, useRef } from "react";
import { formatNumberFa } from "@magic-cottage/shared";
import { BotanicalFrame } from "./BotanicalFrame";
import { MediaCarousel, VideoPoster } from "./MediaGallery";
import { ShopImage } from "./ShopImage";
import { listingMedia } from "../lib/media";
import type { ProductCard } from "../lib/types";

export function ProductPoster({
  product,
  imageIndex = 0,
  onImageIndex,
  media,
}: {
  product: ProductCard;
  imageIndex?: number;
  onImageIndex?: (index: number) => void;
  media?: ReturnType<typeof listingMedia>;
}) {
  const items = media ?? listingMedia(product);
  const art = items[imageIndex] ?? items[0];
  const thumbsRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const strip = thumbsRef.current;
    const active = strip?.querySelector<HTMLElement>(".is-active");
    if (!strip || !active) return;
    const stripBox = strip.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    const delta = activeBox.left - stripBox.left - (stripBox.width - activeBox.width) / 2;
    strip.scrollBy({ left: delta, behavior: "smooth" });
  }, [imageIndex]);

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
          <MediaCarousel
            items={items}
            alt={product.name}
            sizes="(min-width: 760px) 460px, 100vw"
            priority
            index={imageIndex}
            onIndex={onImageIndex}
            showDots={false}
          />
        ) : (
          <span className="portrait-empty" aria-hidden="true">
            ✦
          </span>
        )}
      </div>
      {items.length > 1 ? (
        <div ref={thumbsRef} className="poster-thumbs" role="group" aria-label="رسانه کالا">
          {items.map((image, index) => (
            <button
              key={image.id}
              type="button"
              className={`thumb-button${index === imageIndex ? " is-active" : ""}`}
              aria-pressed={index === imageIndex}
              onClick={() => onImageIndex?.(index)}
            >
              {image.kind === "VIDEO" ? (
                <VideoPoster item={image} />
              ) : (
                <ShopImage
                  src={image.url}
                  alt={image.alt || `${product.name} — تصویر ${index + 1}`}
                  sizes="52px"
                />
              )}
            </button>
          ))}
        </div>
      ) : null}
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
        {product.lengthCm || product.widthCm || product.heightCm ? (
          <div>
            <dt>اندازه</dt>
            <dd>
              {[product.lengthCm, product.widthCm, product.heightCm]
                .filter((value): value is number => Boolean(value))
                .map((value) => `${formatNumberFa(value)}`)
                .join(" × ")}{" "}
              سانتی‌متر
            </dd>
          </div>
        ) : null}
      </dl>
      <footer className="poster-footer">
        <span aria-hidden="true">☾</span>
        <span aria-hidden="true">☽</span>
      </footer>
    </article>
  );
}
