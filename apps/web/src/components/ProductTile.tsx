"use client";

import Link from "next/link";
import { encodeSitePath, formatNumberFa } from "@magic-cottage/shared";
import { CheckIcon, CraftIcon, TileCorners } from "./Icons";
import { Price, discountPercent } from "./Price";
import { QtyStepper } from "./QtyStepper";
import { ShopImage } from "./ShopImage";
import { PromoBadge } from "./PromoBadge";
import { VideoPoster } from "./MediaGallery";
import { CRAFTING_MAX_QTY, cartLineKey, isCraftingLine, useCart, useCartReady } from "../lib/cart";
import { coverMedia } from "../lib/media";
import { productTileEyebrow } from "../lib/tile-eyebrow";
import type { ProductCard } from "../lib/types";

/** The line a tile can add in one tap; sold-out items become a crafting line the shop makes after payment. */
function defaultAdd(product: ProductCard) {
  const crafting = product.soldOut || undefined;
  if (product.kind === "UNIQUE") return { kind: "UNIQUE" as const, productId: product.id, crafting };
  if (product.kind === "STANDARD" && product.options.length === 0) {
    const sku = product.skus.find((row) => row.isDefault) ?? product.skus[0];
    if (!sku || (!crafting && sku.stock < 1)) return null;
    return { kind: "STANDARD" as const, productId: product.id, skuId: sku.id, quantity: 1, crafting };
  }
  return null;
}

export function ProductTile({
  product,
  eager = false,
  hideEyebrowSlugs = [],
}: {
  product: ProductCard;
  eager?: boolean;
  hideEyebrowSlugs?: string[];
}) {
  const add = useCart((s) => s.add);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const items = useCart((s) => s.items);
  const cartReady = useCartReady();

  const href = encodeSitePath(`/product/${product.slug}`);
  const cover = coverMedia(product);
  const soldOut = product.soldOut;
  const lowStock = !soldOut && product.stock > 0 && product.stock <= 3 && product.kind === "STANDARD";
  const off = discountPercent(product.priceToman, product.compareAtToman);
  const quickAdd = defaultAdd(product);
  const uniqueInCart =
    cartReady &&
    product.kind === "UNIQUE" &&
    items.some(
      (line) => line.kind === "UNIQUE" && line.productId === product.id && isCraftingLine(line) === soldOut,
    );
  const standardLine =
    cartReady && quickAdd?.kind === "STANDARD"
      ? items.find(
          (line) => line.kind === "STANDARD" && line.skuId === quickAdd.skuId && isCraftingLine(line) === soldOut,
        )
      : undefined;
  const cartQty = standardLine?.kind === "STANDARD" ? standardLine.quantity : 0;
  const skuStock =
    quickAdd?.kind === "STANDARD"
      ? (product.skus.find((sku) => sku.id === quickAdd.skuId)?.stock ?? product.stock)
      : product.stock;

  function handleAdd() {
    if (!quickAdd) return;
    if (uniqueInCart) {
      remove(cartLineKey(quickAdd));
      return;
    }
    add(quickAdd);
  }

  const eyebrow = productTileEyebrow(product, hideEyebrowSlugs);

  return (
    <article className="tile">
      <div className="tile-body">
        <div className="tile-art">
          {cover?.kind === "VIDEO" ? (
            <Link href={href} className="media-cover-hit" tabIndex={-1} aria-hidden="true">
              <VideoPoster item={cover} />
            </Link>
          ) : cover ? (
            <Link href={href} className="media-cover-hit" tabIndex={-1} aria-hidden="true">
              <ShopImage
                src={cover.url}
                alt=""
                sizes="(min-width: 900px) 270px, (min-width: 600px) 31vw, 50vw"
                priority={eager}
              />
            </Link>
          ) : (
            <Link href={href} className="media-cover-hit" tabIndex={-1} aria-hidden="true">
              <span className="tile-art-empty">✦</span>
            </Link>
          )}
          <TileCorners />
          {soldOut || off > 0 ? (
            <div className="tile-badges">
              {soldOut ? <span className="tile-badge tile-badge--muted">ناموجود</span> : null}
              {off > 0 ? <span className="tile-badge">{formatNumberFa(off)}٪ تخفیف</span> : null}
            </div>
          ) : null}
        </div>
        <Link className="tile-text" href={href}>
          {product.promotion ? <PromoBadge promo={product.promotion} /> : null}
          <p className="tile-eyebrow">{eyebrow || "\u00a0"}</p>
          <h3 className="tile-name">{product.name}</h3>
          <p className="tile-sub">{product.subtitle || "\u00a0"}</p>
        </Link>
        {product.collection ? (
          <a href={encodeSitePath(`/collection/${product.collection.slug}`)} className="tile-set-badge">
            ست هماهنگ: {product.collection.name}
          </a>
        ) : null}
      </div>
      <div className="tile-foot">
        <Price toman={product.priceToman} compareAt={product.compareAtToman} size="sm" />
        {lowStock ? (
          <p className="tile-stock">تنها {formatNumberFa(product.stock)} عدد مانده</p>
        ) : null}
        {quickAdd?.kind === "STANDARD" && cartQty > 0 ? (
          <QtyStepper
            value={cartQty}
            onChange={(next) => setQty(cartLineKey(quickAdd), next)}
            min={0}
            max={soldOut ? CRAFTING_MAX_QTY : Math.max(1, skuStock)}
            label={soldOut ? `تعداد سفارش ساخت ${product.name}` : `تعداد ${product.name}`}
            size="sm"
            tone="seal"
          />
        ) : quickAdd ? (
          <button
            type="button"
            className={`wax-seal wax-seal--sm tile-add${soldOut ? " wax-seal--craft" : ""}${uniqueInCart ? " is-added" : ""}`}
            aria-pressed={uniqueInCart}
            title={soldOut ? "ناموجود است؛ پس از پرداخت برایتان ساخته می‌شود" : undefined}
            onClick={handleAdd}
          >
            {uniqueInCart ? (
              <>
                <CheckIcon />
                افزوده شد
              </>
            ) : soldOut ? (
              <>
                <CraftIcon />
                برام بساز
              </>
            ) : (
              "افزودن به سبد"
            )}
          </button>
        ) : soldOut ? (
          <Link href={href} className="wax-seal wax-seal--sm wax-seal--craft tile-add">
            <CraftIcon />
            برام بساز
          </Link>
        ) : (
          <Link href={href} className="wax-seal wax-seal--sm tile-add">
            {product.kind === "VARIANT" ? "انتخاب گونه" : "انتخاب گزینه"}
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
