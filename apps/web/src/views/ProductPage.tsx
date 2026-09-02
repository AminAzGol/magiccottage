"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { ProductPoster } from "../components/ProductPoster";
import { ProductTile } from "../components/ProductTile";
import { QtyStepper } from "../components/QtyStepper";
import { Price, discountPercent } from "../components/Price";
import { CheckIcon } from "../components/Icons";
import { ShopImage } from "../components/ShopImage";
import { PromoBadge } from "../components/PromoBadge";
import { VideoPoster } from "../components/MediaGallery";
import { listingMedia } from "../lib/media";
import { useCart } from "../lib/cart";
import type { ProductCard } from "../lib/types";

export function ProductPage({ product, related }: { product: ProductCard; related: ProductCard[] }) {
  const add = useCart((s) => s.add);
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [added, setAdded] = useState(false);
  const [pickedValues, setPickedValues] = useState<Record<string, string>>({});
  const [pickedPieces, setPickedPieces] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setQty(1);
    setActiveImage(0);
    setAdded(false);
    setPickedPieces([]);
    const initial: Record<string, string> = {};
    for (const option of product.options) {
      const first = option.values[0];
      if (first) initial[option.id] = first.id;
    }
    setPickedValues(initial);
  }, [product.id, product.options]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const matchedSku = useMemo(() => {
    if (product.kind !== "STANDARD") return product.skus[0] ?? null;
    if (!product.options.length) return product.skus.find((sku) => sku.isDefault) ?? product.skus[0] ?? null;
    const selected = product.options.map((option) => pickedValues[option.id]).filter(Boolean);
    return (
      product.skus.find(
        (sku) =>
          sku.optionValueIds.length === selected.length &&
          selected.every((id) => sku.optionValueIds.includes(id)),
      ) ?? null
    );
  }, [product, pickedValues]);

  const availableStock =
    product.kind === "STANDARD" ? (matchedSku?.stock ?? 0) : product.kind === "UNIQUE" ? (product.uniqueAvailable ? 1 : 0) : product.pieces.filter((p) => p.isAvailable).length;
  const soldOut =
    product.kind === "VARIANT"
      ? product.pieces.every((piece) => !piece.isAvailable)
      : availableStock < 1;
  const variantQty = product.kind === "VARIANT" ? pickedPieces.length : 1;
  const priceTimes = Math.max(1, variantQty);
  const shownPrice = product.priceToman * priceTimes;
  const shownCompareAt = product.compareAtToman != null ? product.compareAtToman * priceTimes : null;
  const off = discountPercent(product.priceToman, product.compareAtToman);

  function flashAdded() {
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  }

  function handleAdd() {
    if (product.kind === "UNIQUE") {
      add({ kind: "UNIQUE", productId: product.id });
      flashAdded();
      return;
    }
    if (product.kind === "STANDARD") {
      if (!matchedSku || matchedSku.stock < 1) return;
      add({ kind: "STANDARD", productId: product.id, skuId: matchedSku.id, quantity: qty });
      flashAdded();
      return;
    }
    const chosen = product.pieces.filter((piece) => pickedPieces.includes(piece.id) && piece.isAvailable);
    for (const piece of chosen) {
      add({ kind: "VARIANT", productId: product.id, pieceId: piece.id });
    }
    if (chosen.length) {
      setPickedPieces([]);
      flashAdded();
    }
  }

  const gallery = listingMedia(product);
  const skuCoverUrl = matchedSku?.imageUrl ?? null;
  const skuCover =
    skuCoverUrl
      ? gallery.find((item) => item.url === skuCoverUrl) ?? {
          id: matchedSku!.id,
          url: skuCoverUrl,
          alt: matchedSku?.label ?? product.name,
          kind: "IMAGE" as const,
        }
      : null;
  const displayMedia = skuCover && !gallery.some((item) => item.url === skuCover.url) ? [skuCover, ...gallery] : gallery;

  useEffect(() => {
    if (!skuCoverUrl) return;
    const index = displayMedia.findIndex((item) => item.url === skuCoverUrl);
    if (index >= 0) setActiveImage(index);
  }, [matchedSku?.id, skuCoverUrl]);

  const canAdd =
    product.kind === "VARIANT" ? pickedPieces.length > 0 : !soldOut && (product.kind !== "STANDARD" || Boolean(matchedSku && matchedSku.stock >= 1));

  const addLabel = soldOut && product.kind !== "VARIANT" ? (
    "ناموجود"
  ) : added ? (
    <>
      <CheckIcon />
      افزوده شد
    </>
  ) : product.kind === "VARIANT" ? (
    "افزودن گونه‌های انتخاب‌شده"
  ) : (
    "افزودن به سبد"
  );

  return (
    <>
      <nav className="breadcrumb" aria-label="مسیر">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/shop/${product.shelf.slug}`}>{product.shelf.name}</Link>
        {product.collection ? (
          <>
            <span aria-hidden="true">›</span>
            <Link href={`/collection/${product.collection.slug}`}>{product.collection.name}</Link>
          </>
        ) : null}
        <span aria-hidden="true">›</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="product-layout">
        <div className="product-art">
          <ProductPoster product={product} imageIndex={activeImage} media={displayMedia} />
          {displayMedia.length > 1 ? (
            <div className="thumb-strip" role="group" aria-label="رسانه کالا">
              {displayMedia.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  className={`thumb-button${index === activeImage ? " is-active" : ""}`}
                  aria-pressed={index === activeImage}
                  onClick={() => setActiveImage(index)}
                >
                  {image.kind === "VIDEO" ? (
                    <VideoPoster item={image} />
                  ) : (
                    <ShopImage
                      src={image.url}
                      alt={image.alt || `${product.name} — تصویر ${index + 1}`}
                      sizes="62px"
                    />
                  )}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <aside className="purchase-panel panel" aria-label="خرید کالا">
          {product.promotion ? <PromoBadge promo={product.promotion} /> : null}
          <div className="purchase-price">
            <Price toman={shownPrice} compareAt={shownCompareAt} size="lg" />
            {off > 0 ? <span className="save-badge">{formatNumberFa(off)}٪ تخفیف</span> : null}
          </div>

          <p className={`stock-line${soldOut ? " is-out" : ""}`}>
            {product.kind === "UNIQUE"
              ? soldOut
                ? "این قلم یکتا فروخته شده"
                : "فقط یک عدد از این قلم در قفسه است"
              : product.kind === "VARIANT"
                ? soldOut
                  ? "هیچ گونه‌ای در قفسه نیست"
                  : `${formatNumberFa(availableStock)} گونه در قفسه است`
                : soldOut
                  ? "این قلم فعلاً در قفسه نیست"
                  : availableStock <= 3
                    ? `تنها ${formatNumberFa(availableStock)} عدد در قفسه مانده`
                    : `${formatNumberFa(availableStock)} عدد در قفسه موجود است`}
          </p>

          {product.kind === "STANDARD" && product.options.length > 0 ? (
            <div className="option-picks">
              {product.options.map((option) => (
                <fieldset key={option.id} className="option-row">
                  <legend>{option.name}</legend>
                  <div className="chip-row">
                    {option.values.map((value) => (
                      <button
                        key={value.id}
                        type="button"
                        className={`chip${pickedValues[option.id] === value.id ? " is-on" : ""}`}
                        onClick={() => setPickedValues((prev) => ({ ...prev, [option.id]: value.id }))}
                      >
                        {value.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          ) : null}

          {product.kind === "VARIANT" ? (
            <ul className="piece-list">
              {product.pieces.map((piece) => (
                <li key={piece.id}>
                  <label className={`piece-card${!piece.isAvailable ? " is-out" : ""}`}>
                    <input
                      type="checkbox"
                      disabled={!piece.isAvailable}
                      checked={pickedPieces.includes(piece.id)}
                      onChange={() =>
                        setPickedPieces((prev) =>
                          prev.includes(piece.id) ? prev.filter((id) => id !== piece.id) : [...prev, piece.id],
                        )
                      }
                    />
                    {piece.imageUrl ? (
                      <span className="piece-thumb">
                        <ShopImage src={piece.imageUrl} alt="" sizes="56px" />
                      </span>
                    ) : null}
                    <span>
                      <strong>{piece.name}</strong>
                      <small>{piece.isAvailable ? "موجود" : "فروخته‌شده"}</small>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="buy-row">
            {product.kind === "STANDARD" ? (
              <QtyStepper value={qty} onChange={setQty} max={Math.max(1, availableStock)} />
            ) : null}
            <button
              type="button"
              className={`wax-seal${added ? " is-added" : ""}`}
              disabled={!canAdd || (soldOut && product.kind !== "VARIANT")}
              onClick={handleAdd}
            >
              {addLabel}
            </button>
          </div>

          <section className="lore">
            <h2>روایت این قلم</h2>
            <p>{product.description}</p>
          </section>

          {product.tags.length > 0 ? (
            <ul className="tag-row">
              {product.tags.map((label) => (
                <li key={label.id}>
                  <Link href={`/shop?tag=${label.slug}`} className="chip chip--link">
                    {label.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </aside>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="related-title">
          <div className="section-head">
            <h2 className="section-title" id="related-title">
              از همین قفسه
            </h2>
            <Link href={`/shop/${product.shelf.slug}`} className="section-link">
              همهٔ {product.shelf.name}
            </Link>
          </div>
          <div className="tile-grid">
            {related.map((rel) => (
              <ProductTile key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="buy-bar">
        <Price toman={shownPrice} compareAt={shownCompareAt} size="sm" />
        {product.kind === "STANDARD" ? (
          <QtyStepper value={qty} onChange={setQty} max={Math.max(1, availableStock)} size="sm" />
        ) : null}
        <button
          type="button"
          className={`wax-seal${added ? " is-added" : ""}`}
          disabled={!canAdd || (soldOut && product.kind !== "VARIANT")}
          onClick={handleAdd}
        >
          {addLabel}
        </button>
      </div>
    </>
  );
}
