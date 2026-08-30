"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { CheckIcon, TileCorners } from "./Icons";
import { Price, discountPercent } from "./Price";
import { ShopImage } from "./ShopImage";
import { useCart } from "../lib/cart";
import type { ProductCard } from "../lib/types";

export function ProductTile({ product, eager = false }: { product: ProductCard; eager?: boolean }) {
  const add = useCart((s) => s.add);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const art = product.images[0];
  const soldOut = product.stock < 1;
  const lowStock = !soldOut && product.stock <= 3;
  const off = discountPercent(product.priceToman, product.compareAtToman);

  function handleAdd() {
    add(product.id);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1600);
  }

  return (
    <article className="tile">
      <Link className="tile-link" href={`/product/${product.slug}`}>
        <div className="tile-art">
          {art ? (
            <ShopImage
              src={art.url}
              alt={art.alt || product.name}
              sizes="(min-width: 900px) 270px, (min-width: 600px) 31vw, 50vw"
              priority={eager}
            />
          ) : (
            <span className="tile-art-empty" aria-hidden="true">
              ✦
            </span>
          )}
          <TileCorners />
          {soldOut ? (
            <span className="tile-badge tile-badge--muted">ناموجود</span>
          ) : off > 0 ? (
            <span className="tile-badge">{formatNumberFa(off)}٪ تخفیف</span>
          ) : null}
        </div>
        <div className="tile-text">
          <p className="tile-eyebrow">{product.collectionLine}</p>
          <h3 className="tile-name">{product.name}</h3>
          <p className="tile-sub">{product.subtitle}</p>
        </div>
      </Link>
      <div className="tile-foot">
        <Price toman={product.priceToman} compareAt={product.compareAtToman} size="sm" />
        {lowStock ? (
          <p className="tile-stock">تنها {formatNumberFa(product.stock)} عدد مانده</p>
        ) : null}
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
