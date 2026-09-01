"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { ProductTile } from "../components/ProductTile";
import { Price } from "../components/Price";
import { PromoBadge } from "../components/PromoBadge";
import { MediaCarousel } from "../components/MediaGallery";
import { CheckIcon } from "../components/Icons";
import { listingMedia } from "../lib/media";
import { useCart } from "../lib/cart";
import type { CollectionDetail } from "../lib/types";

export function CollectionPage({ collection }: { collection: CollectionDetail }) {
  const add = useCart((s) => s.add);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function handleAdd() {
    add({ kind: "COLLECTION", collectionId: collection.id });
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  }

  const addLabel = added ? (
    <>
      <CheckIcon />
      افزوده شد
    </>
  ) : (
    "خرید کل مجموعه"
  );

  return (
    <>
      <nav className="breadcrumb" aria-label="مسیر">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">›</span>
        <Link href={`/shop/${collection.shelf.slug}`}>{collection.shelf.name}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{collection.name}</span>
      </nav>

      <header className="collection-hero panel">
        {listingMedia(collection).length ? (
          <span className="collection-hero-art">
            <MediaCarousel
              items={listingMedia(collection)}
              alt={collection.name}
              sizes="(min-width: 760px) 280px, 40vw"
            />
          </span>
        ) : null}
        <div>
          {collection.promotion ? <PromoBadge promo={collection.promotion} /> : null}
          <p className="eyebrow">مجموعه</p>
          <h1>{collection.name}</h1>
          {collection.description ? <p className="shop-intro">{collection.description}</p> : null}
          <div className="purchase-price">
            <Price
              toman={collection.bundlePriceToman}
              compareAt={collection.bundleCompareAtToman}
              size="lg"
            />
            {collection.discountPercent ? (
              <span className="save-badge">{formatNumberFa(collection.discountPercent)}٪ تخفیف مجموعه</span>
            ) : null}
          </div>
          {collection.bundleAvailable ? (
            <div className="buy-row">
              <button type="button" className={`wax-seal${added ? " is-added" : ""}`} onClick={handleAdd}>
                {addLabel}
              </button>
            </div>
          ) : (
            <p className="notice">خرید کل مجموعه وقتی ممکن است که همهٔ قلم‌ها در قفسه باشند.</p>
          )}
        </div>
      </header>

      <section aria-labelledby="members-title">
        <div className="section-head">
          <h2 className="section-title" id="members-title">
            قلم‌های مجموعه
          </h2>
          <p className="result-count">{formatNumberFa(collection.products.length)} قلم</p>
        </div>
        <div className="tile-grid">
          {collection.products.map((product) => (
            <ProductTile key={product.id} product={product} />
          ))}
        </div>
      </section>

      {collection.bundleAvailable ? (
        <div className="buy-bar">
          <Price toman={collection.bundlePriceToman} size="sm" />
          <button type="button" className={`wax-seal${added ? " is-added" : ""}`} onClick={handleAdd}>
            {addLabel}
          </button>
        </div>
      ) : null}
    </>
  );
}
