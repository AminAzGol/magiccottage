"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { ProductPoster } from "../components/ProductPoster";
import { ProductTile } from "../components/ProductTile";
import { QtyStepper } from "../components/QtyStepper";
import { Price, discountPercent } from "../components/Price";
import { CheckIcon } from "../components/Icons";
import { ShopImage } from "../components/ShopImage";
import { useCart } from "../lib/cart";
import type { ProductCard } from "../lib/types";

export function ProductPage({ product, related }: { product: ProductCard; related: ProductCard[] }) {
  const add = useCart((s) => s.add);
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setQty(1);
    setActiveImage(0);
    setAdded(false);
  }, [product.id]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const soldOut = product.stock < 1;
  const off = discountPercent(product.priceToman, product.compareAtToman);

  function handleAdd() {
    add(product.id, qty);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  }

  const addLabel = soldOut ? (
    "ناموجود"
  ) : added ? (
    <>
      <CheckIcon />
      افزوده شد
    </>
  ) : (
    "افزودن به سبد"
  );

  return (
    <>
      <nav className="breadcrumb" aria-label="مسیر">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/shop/${product.category.slug}`}>{product.category.name}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      <div className="product-layout">
        <div className="product-art">
          <ProductPoster product={product} imageIndex={activeImage} />
          {product.images.length > 1 ? (
            <div className="thumb-strip" role="group" aria-label="تصاویر کالا">
              {product.images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  className={`thumb-button${index === activeImage ? " is-active" : ""}`}
                  aria-pressed={index === activeImage}
                  onClick={() => setActiveImage(index)}
                >
                  <ShopImage
                    src={image.url}
                    alt={image.alt || `${product.name} — تصویر ${index + 1}`}
                    sizes="62px"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <aside className="purchase-panel panel" aria-label="خرید کالا">
          <div className="purchase-price">
            <Price toman={product.priceToman} compareAt={product.compareAtToman} size="lg" />
            {off > 0 ? <span className="save-badge">{formatNumberFa(off)}٪ تخفیف</span> : null}
          </div>

          <p className={`stock-line${soldOut ? " is-out" : ""}`}>
            {soldOut
              ? "این قلم فعلاً در قفسه نیست"
              : product.stock <= 3
                ? `تنها ${formatNumberFa(product.stock)} عدد در قفسه مانده`
                : `${formatNumberFa(product.stock)} عدد در قفسه موجود است`}
          </p>

          <div className="buy-row">
            <QtyStepper value={qty} onChange={setQty} max={Math.max(1, product.stock)} />
            <button
              type="button"
              className={`wax-seal${added ? " is-added" : ""}`}
              disabled={soldOut}
              onClick={handleAdd}
            >
              {addLabel}
            </button>
          </div>

          <p className="pay-note">
            پرداخت آنلاین نداریم؛ سفارش ثبت می‌شود و برای هماهنگی پرداخت با شما تماس می‌گیریم.
          </p>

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
            <Link href={`/shop/${product.category.slug}`} className="section-link">
              همهٔ {product.category.name}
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
        <Price toman={product.priceToman} size="sm" />
        <QtyStepper value={qty} onChange={setQty} max={Math.max(1, product.stock)} size="sm" />
        <button
          type="button"
          className={`wax-seal${added ? " is-added" : ""}`}
          disabled={soldOut}
          onClick={handleAdd}
        >
          {addLabel}
        </button>
      </div>
    </>
  );
}
