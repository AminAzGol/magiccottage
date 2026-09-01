"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { CheckIcon, TileCorners } from "./Icons";
import { Price, discountPercent } from "./Price";
import { ShopImage } from "./ShopImage";
import { PromoBadge } from "./PromoBadge";
import { VideoPoster } from "./MediaGallery";
import { useCart } from "../lib/cart";
import { coverMedia } from "../lib/media";
import type { ProductCard } from "../lib/types";

function defaultAdd(product: ProductCard) {
  if (product.soldOut) return null;
  if (product.kind === "UNIQUE") return { kind: "UNIQUE" as const, productId: product.id };
  if (product.kind === "STANDARD" && product.options.length === 0) {
    const sku = product.skus.find((row) => row.isDefault) ?? product.skus[0];
    if (!sku || sku.stock < 1) return null;
    return { kind: "STANDARD" as const, productId: product.id, skuId: sku.id, quantity: 1 };
  }
  return null;
}

export function ProductTile({ product, eager = false }: { product: ProductCard; eager?: boolean }) {
  const add = useCart((s) => s.add);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const cover = coverMedia(product);
  const soldOut = product.soldOut;
  const lowStock = !soldOut && product.stock > 0 && product.stock <= 3 && product.kind === "STANDARD";
  const off = discountPercent(product.priceToman, product.compareAtToman);
  const quickAdd = defaultAdd(product);

  function handleAdd() {
    if (!quickAdd) return;
    add(quickAdd);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1600);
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
        {quickAdd ? (
          <button
            type="button"
            className={`wax-seal wax-seal--sm tile-add${added ? " is-added" : ""}`}
            disabled={soldOut}
            onClick={handleAdd}
          >
            {soldOut ? (
              "ناموجود"
            ) : added ? (
              <>
                <CheckIcon />
                افزوده شد
              </>
            ) : (
              "افزودن به سبد"
            )}
          </button>
        ) : (
          <Link href={`/product/${product.slug}`} className="wax-seal wax-seal--sm tile-add">
            {soldOut ? "ناموجود" : product.kind === "VARIANT" ? "انتخاب گونه" : "انتخاب گزینه"}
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
