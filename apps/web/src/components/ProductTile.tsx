"use client";

import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { CheckIcon, TileCorners } from "./Icons";
import { Price, discountPercent } from "./Price";
import { QtyStepper } from "./QtyStepper";
import { ShopImage } from "./ShopImage";
import { PromoBadge } from "./PromoBadge";
import { VideoPoster } from "./MediaGallery";
import { cartLineKey, useCart, useCartReady } from "../lib/cart";
import { coverMedia } from "../lib/media";
import type { ProductCard } from "../lib/types";

function defaultVariant(product: ProductCard) {
  return product.variants.find((v) => v.isActive && v.stock > 0) ?? product.variants.find((v) => v.isActive) ?? null;
}

function defaultAdd(product: ProductCard) {
  if (product.soldOut) return null;
  if (product.hasVariants) {
    const variant = defaultVariant(product);
    if (!variant) return null;
    return { kind: "PRODUCT" as const, productId: product.id, variantId: variant.id, quantity: 1 };
  }
  if (product.stock < 1) return null;
  return { kind: "PRODUCT" as const, productId: product.id, quantity: 1 };
}

export function ProductTile({ product, eager = false }: { product: ProductCard; eager?: boolean }) {
  const add = useCart((s) => s.add);
  const setQty = useCart((s) => s.setQty);
  const items = useCart((s) => s.items);
  const cartReady = useCartReady();

  const cover = coverMedia(product);
  const soldOut = product.soldOut;
  const threshold = product.lowStockThreshold ?? 5;
  const lowStock = !soldOut && product.stock > 0 && product.stock <= threshold;
  const off = discountPercent(product.priceToman, product.compareAtToman);
  const quickAdd = defaultAdd(product);
  const cartLine =
    cartReady && quickAdd
      ? items.find((line) => line.kind === "PRODUCT" && cartLineKey(line) === cartLineKey(quickAdd))
      : undefined;
  const cartQty = cartLine?.kind === "PRODUCT" ? cartLine.quantity ?? 1 : 0;
  const maxStock = quickAdd?.variantId
    ? (product.variants.find((v) => v.id === quickAdd.variantId)?.stock ?? product.stock)
    : product.stock;

  function handleAdd() {
    if (!quickAdd) return;
    add(quickAdd);
  }

  const eyebrow = product.collection?.name ?? product.shelf?.name ?? "";

  return (
    <article className="tile">
      <div className="tile-body">
        <div className="tile-art">
          {cover?.kind === "VIDEO" ? (
            <Link href={`/product/${product.slug}`} className="media-cover-hit" tabIndex={-1} aria-hidden="true">
              <VideoPoster item={cover} />
            </Link>
          ) : cover ? (
            <Link href={`/product/${product.slug}`} className="media-cover-hit" tabIndex={-1} aria-hidden="true">
              <ShopImage
                src={cover.url}
                alt=""
                sizes="(min-width: 900px) 270px, (min-width: 600px) 31vw, 50vw"
                priority={eager}
              />
            </Link>
          ) : (
            <Link href={`/product/${product.slug}`} className="media-cover-hit" tabIndex={-1} aria-hidden="true">
              <span className="tile-art-empty">✦</span>
            </Link>
          )}
          <TileCorners />
          {soldOut ? (
            <span className="tile-badge tile-badge--muted">ناموجود</span>
          ) : off > 0 ? (
            <span className="tile-badge">{formatNumberFa(off)}٪ تخفیف</span>
          ) : null}
        </div>
        <Link className="tile-text" href={`/product/${product.slug}`}>
          {product.promotion ? <PromoBadge promo={product.promotion} /> : null}
          <p className="tile-eyebrow">{eyebrow}</p>
          <h3 className="tile-name">{product.name}</h3>
          <p className="tile-sub">{product.subtitle}</p>
        </Link>
      </div>
      <div className="tile-foot">
        <Price toman={product.priceToman} compareAt={product.compareAtToman} size="sm" />
        {lowStock ? (
          <p className="tile-stock">تنها {formatNumberFa(product.stock)} عدد مانده</p>
        ) : null}
        {soldOut ? (
          <button type="button" className="wax-seal wax-seal--sm tile-add is-sold-out" disabled>
            ناموجود
          </button>
        ) : quickAdd && cartQty > 0 ? (
          <QtyStepper
            value={cartQty}
            onChange={(next) => setQty(cartLineKey(quickAdd), next)}
            min={0}
            max={Math.max(1, maxStock)}
            label={`تعداد ${product.name}`}
            size="sm"
            tone="seal"
          />
        ) : quickAdd && !product.hasVariants ? (
          <button type="button" className="wax-seal wax-seal--sm tile-add" onClick={handleAdd}>
            افزودن به سبد
          </button>
        ) : quickAdd ? (
          <button type="button" className="wax-seal wax-seal--sm tile-add" onClick={handleAdd}>
            افزودن به سبد
          </button>
        ) : (
          <Link href={`/product/${product.slug}`} className="wax-seal wax-seal--sm tile-add">
            {product.hasVariants ? "انتخاب تنوع" : "مشاهده کالا"}
          </Link>
        )}
      </div>
    </article>
  );
}

export function TileSkeleton() {
  return (
    <div className="tile tile--skeleton" aria-hidden="true">
      <div className="tile-art skeleton-block" />
      <div className="tile-text">
        <span className="skeleton-line" style={{ width: "45%" }} />
        <span className="skeleton-line" style={{ width: "80%", height: 15 }} />
        <span className="skeleton-line" style={{ width: "60%" }} />
      </div>
      <div className="tile-foot">
        <span className="skeleton-line" style={{ width: "50%", height: 15 }} />
        <span className="skeleton-line" style={{ width: "100%", height: 40, marginTop: 8 }} />
      </div>
    </div>
  );
}
