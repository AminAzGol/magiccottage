"use client";

import Link from "next/link";
import { encodeSitePath, formatNumberFa } from "@magic-cottage/shared";
import { ProductTile } from "../components/ProductTile";
import { Price } from "../components/Price";
import { PromoBadge } from "../components/PromoBadge";
import { MediaCarousel } from "../components/MediaGallery";
import { CheckIcon } from "../components/Icons";
import { listingMedia } from "../lib/media";
import { cartLineKey, useCart, useCartReady } from "../lib/cart";
import { JsonLd } from "../components/JsonLd";
import { breadcrumbJsonLd } from "../lib/seo";
import type { CollectionDetail } from "../lib/types";

export function CollectionPage({ collection }: { collection: CollectionDetail }) {
  const add = useCart((s) => s.add);
  const remove = useCart((s) => s.remove);
  const items = useCart((s) => s.items);
  const cartReady = useCartReady();
  const added =
    cartReady && items.some((line) => line.kind === "COLLECTION" && line.collectionId === collection.id);

  function handleAdd() {
    const line = { kind: "COLLECTION" as const, collectionId: collection.id };
    if (added) {
      remove(cartLineKey(line));
      return;
    }
    add(line);
  }

  const addLabel = added ? (
    <>
      <CheckIcon />
      افزوده شد
    </>
  ) : (
    "خرید کل مجموعه"
  );

  const sharedPrimary = collection.products[0]?.primaryShelf;
  const samePrimary =
    sharedPrimary && collection.products.every((product) => product.primaryShelf?.id === sharedPrimary.id)
      ? sharedPrimary
      : collection.shelf;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "خانه", path: "/" },
          { name: "فروشگاه", path: "/shop" },
          ...(samePrimary ? [{ name: samePrimary.name, path: `/shop/${samePrimary.slug}` }] : []),
          { name: collection.name, path: `/collection/${collection.slug}` },
        ])}
      />
      <nav className="breadcrumb" aria-label="مسیر">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">›</span>
        <Link href="/shop">فروشگاه</Link>
        {samePrimary ? (
          <>
            <span aria-hidden="true">›</span>
            <Link href={encodeSitePath(`/shop/${samePrimary.slug}`)}>{samePrimary.name}</Link>
          </>
        ) : null}
        <span aria-hidden="true">›</span>
        <span aria-current="page">{collection.name}</span>
      </nav>

      <header className="collection-hero panel">
        {listingMedia(collection).length ? (
          <span className="collection-hero-art">
            <MediaCarousel
              items={listingMedia(collection)}
              alt={collection.name}
              sizes="(min-width: 700px) 36vw, 100vw"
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
              <button
                type="button"
                className={`wax-seal${added ? " is-added" : ""}`}
                aria-pressed={added}
                onClick={handleAdd}
              >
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
