"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { variantPrice } from "../lib/product-price";
import { ProductPoster } from "../components/ProductPoster";
import { ProductTile } from "../components/ProductTile";
import { QtyStepper } from "../components/QtyStepper";
import { Price, discountPercent } from "../components/Price";
import { CheckIcon } from "../components/Icons";
import { ShopImage } from "../components/ShopImage";
import { PromoBadge } from "../components/PromoBadge";
import { VideoPoster } from "../components/MediaGallery";
import { ArticleMarkdown } from "../components/ArticleMarkdown";
import { listingMedia } from "../lib/media";
import { cartLineKey, useCart, useCartReady } from "../lib/cart";
import type { ProductCard, ProductVariant } from "../lib/types";

function ProductPurchaseActions({
  size = "md",
  soldOut,
  showAdded,
  buyDisabled,
  addLabel,
  stepper,
  onAdd,
}: {
  size?: "sm" | "md";
  soldOut: boolean;
  showAdded: boolean;
  buyDisabled: boolean;
  addLabel: ReactNode;
  stepper: { value: number; max: number; label: string; onChange: (next: number) => void } | null;
  onAdd: () => void;
}) {
  if (stepper) {
    return (
      <QtyStepper
        value={stepper.value}
        onChange={stepper.onChange}
        min={0}
        max={stepper.max}
        label={stepper.label}
        size={size}
        tone="seal"
      />
    );
  }

  return (
    <button
      type="button"
      className={`wax-seal${soldOut ? " is-sold-out" : ""}${showAdded ? " is-added" : ""}`}
      disabled={buyDisabled}
      onClick={onAdd}
    >
      {addLabel}
    </button>
  );
}

export function ProductPage({ product, related }: { product: ProductCard; related: ProductCard[] }) {
  const add = useCart((s) => s.add);
  const setCartQty = useCart((s) => s.setQty);
  const items = useCart((s) => s.items);
  const cartReady = useCartReady();
  const [activeImage, setActiveImage] = useState(0);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const activeVariants = useMemo(() => product.variants.filter((v) => v.isActive), [product.variants]);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.selectedVariantId ?? activeVariants[0]?.id ?? null,
  );

  useEffect(() => {
    setActiveImage(0);
    setAdded(false);
    setSelectedVariantId(product.selectedVariantId ?? activeVariants[0]?.id ?? null);
  }, [product.id, product.selectedVariantId, activeVariants]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const selectedVariant = activeVariants.find((v) => v.id === selectedVariantId) ?? null;
  const availableStock = selectedVariant ? selectedVariant.stock : product.stock;
  const soldOut = availableStock < 1;
  const threshold = product.lowStockThreshold ?? 5;
  const { price: shownPrice, compareAt: shownCompareAt } = variantPrice(product, selectedVariant);
  const off = discountPercent(shownPrice, shownCompareAt);

  const linePayload = {
    kind: "PRODUCT" as const,
    productId: product.id,
    variantId: product.hasVariants ? selectedVariant?.id : undefined,
    quantity: 1,
  };
  const cartLine =
    cartReady && !soldOut
      ? items.find((line) => line.kind === "PRODUCT" && cartLineKey(line) === cartLineKey(linePayload))
      : undefined;
  const cartQty = cartLine?.kind === "PRODUCT" ? cartLine.quantity ?? 1 : 0;

  function flashAdded() {
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  }

  function handleAdd() {
    if (soldOut) return;
    if (product.hasVariants && !selectedVariant) return;
    add({ ...linePayload, quantity: 1 });
    flashAdded();
  }

  const gallery = listingMedia(product);
  const variantCoverUrl = selectedVariant?.imageUrl ?? null;
  const variantCover =
    variantCoverUrl
      ? gallery.find((item) => item.url === variantCoverUrl) ?? {
          id: selectedVariant!.id,
          url: variantCoverUrl,
          alt: selectedVariant?.label ?? product.name,
          kind: "IMAGE" as const,
        }
      : null;
  const displayMedia =
    variantCover && !gallery.some((item) => item.url === variantCover.url) ? [variantCover, ...gallery] : gallery;

  useEffect(() => {
    if (!variantCoverUrl) return;
    const index = displayMedia.findIndex((item) => item.url === variantCoverUrl);
    if (index >= 0) setActiveImage(index);
  }, [selectedVariant?.id, variantCoverUrl, displayMedia]);

  const buyDisabled = soldOut || (product.hasVariants && !selectedVariant);
  const showAdded = added || cartQty > 0;
  const addLabel = soldOut ? (
    "ناموجود"
  ) : showAdded ? (
    <>
      <CheckIcon />
      افزوده شد
    </>
  ) : (
    "افزودن به سبد"
  );

  const purchaseStepper =
    !soldOut && cartQty > 0
      ? {
          value: cartQty,
          max: Math.max(1, availableStock),
          label: `تعداد ${product.name}`,
          onChange: (next: number) => setCartQty(cartLineKey(linePayload), next),
        }
      : null;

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
            {soldOut
              ? "این قلم فعلاً در قفسه نیست"
              : availableStock <= threshold
                ? `تنها ${formatNumberFa(availableStock)} عدد در قفسه مانده`
                : `${formatNumberFa(availableStock)} عدد در قفسه موجود است`}
          </p>

          {product.hasVariants && activeVariants.length > 0 ? (
            <div className="option-picks">
              <fieldset className="option-row">
                <legend>تنوع</legend>
                <div className="chip-row">
                  {activeVariants.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      className={`chip${selectedVariantId === variant.id ? " is-on" : ""}`}
                      disabled={variant.stock < 1}
                      onClick={() => setSelectedVariantId(variant.id)}
                    >
                      {variant.colorHex ? (
                        <span
                          aria-hidden="true"
                          style={{
                            display: "inline-block",
                            width: 12,
                            height: 12,
                            borderRadius: "50%",
                            marginInlineEnd: 6,
                            verticalAlign: "middle",
                            backgroundColor: variant.colorHex,
                            border: "1px solid rgba(0,0,0,0.15)",
                          }}
                        />
                      ) : null}
                      {variant.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          ) : null}

          <div className="buy-row">
            <ProductPurchaseActions
              soldOut={soldOut}
              showAdded={showAdded}
              buyDisabled={buyDisabled}
              addLabel={addLabel}
              stepper={purchaseStepper}
              onAdd={handleAdd}
            />
          </div>

          <section className="lore">
            <h2>روایت این قلم</h2>
            <ArticleMarkdown markdown={product.description} media={product.media ?? product.images ?? []} />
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
        <ProductPurchaseActions
          size="sm"
          soldOut={soldOut}
          showAdded={showAdded}
          buyDisabled={buyDisabled}
          addLabel={addLabel}
          stepper={purchaseStepper}
          onAdd={handleAdd}
        />
      </div>
    </>
  );
}
