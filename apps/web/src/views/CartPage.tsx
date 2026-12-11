"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { encodeSitePath, formatNumberFa } from "@magic-cottage/shared";
import { api } from "../lib/api";
import { Price } from "../components/Price";
import { QtyStepper } from "../components/QtyStepper";
import { TrashIcon } from "../components/Icons";
import { ShopImage } from "../components/ShopImage";
import { coverMedia, type MediaItem } from "../lib/media";
import { StoryPlayer, VideoPoster } from "../components/MediaGallery";
import {
  CRAFTING_MAX_QTY,
  cartCollectionIds,
  cartLineKey,
  cartProductIds,
  isCraftingLine,
  useCart,
  useCartReady,
} from "../lib/cart";
import { useCraftingDays } from "../lib/crafting";
import type { CollectionDetail, Paginated, ProductCard } from "../lib/types";

function CartLineHold() {
  return (
    <div className="cart-line">
      <span className="skeleton-block cart-thumb" />
      <div className="cart-line-main">
        <span className="skeleton-line" style={{ width: "68%", height: 18 }} />
        <span className="skeleton-line" style={{ width: "42%" }} />
        <span className="skeleton-line" style={{ width: "36%" }} />
      </div>
      <div className="cart-line-controls">
        <span className="skeleton-line" style={{ width: 112, height: 36, margin: 0 }} />
        <span className="skeleton-line" style={{ width: 88, height: 22, margin: 0 }} />
      </div>
    </div>
  );
}

function CartSummaryHold() {
  return (
    <aside className="summary panel" aria-hidden="true">
      <h2>جمع‌بندی</h2>
      <dl className="summary-rows">
        <div>
          <dt>جمع کالاها</dt>
          <dd>
            <Price toman={0} />
          </dd>
        </div>
        <div>
          <dt>هزینهٔ ارسال</dt>
          <dd className="summary-muted">در گام بعد</dd>
        </div>
      </dl>
      <p className="summary-total">
        <span>مبلغ فعلی</span>
        <Price toman={0} size="lg" />
      </p>
      <span className="wax-seal summary-cta">ادامه به ثبت سفارش</span>
      <span className="link-button">ادامهٔ خرید</span>
    </aside>
  );
}

function CartEmptyHold() {
  return (
    <div className="empty-state stable-hold cart-empty-hold">
      <p className="empty-state-mark" aria-hidden="true">
        ✦
      </p>
      <h1 className="empty-state-title">سبد حصیری خالی است</h1>
      <p>هنوز چیزی از قفسه‌ها برنداشته‌اید.</p>
      <Link href="/shop" className="wax-seal">
        گشتی در فروشگاه
      </Link>
    </div>
  );
}

export function CartPage() {
  const ready = useCartReady();
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const [story, setStory] = useState<MediaItem | null>(null);
  const craftingDays = useCraftingDays();

  const productIds = cartProductIds(items);
  const collectionIds = cartCollectionIds(items);

  const products = useQuery({
    queryKey: ["products", "cart", productIds.join(",")],
    queryFn: () =>
      api<Paginated<ProductCard>>(`/products?ids=${encodeURIComponent(productIds.join(","))}&pageSize=48`),
    enabled: productIds.length > 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const collections = useQuery({
    queryKey: ["collections", "cart"],
    queryFn: () => api<CollectionDetail[]>("/collections"),
    enabled: collectionIds.length > 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const byProduct = new Map((products.data?.items ?? []).map((p) => [p.id, p]));
  const byCollection = new Map((collections.data ?? []).map((c) => [c.id, c]));

  const lines = items
    .map((line) => {
      const key = cartLineKey(line);
      if (line.kind === "COLLECTION") {
        const collection = byCollection.get(line.collectionId);
        return collection
          ? {
              key,
              line,
              quantity: 1,
              price: collection.bundlePriceToman,
              max: 1,
              label: collection.name,
              href: encodeSitePath(`/collection/${collection.slug}`),
              cover: coverMedia(collection),
              sub: "خرید کل مجموعه",
            }
          : null;
      }
      const product = byProduct.get(line.productId);
      if (!product) return null;
      if (line.kind === "UNIQUE") {
        return {
          key,
          line,
          quantity: 1,
          price: product.priceToman,
          max: 1,
          label: product.name,
          href: encodeSitePath(`/product/${product.slug}`),
          cover: coverMedia(product),
          sub: "تک‌موجودی",
        };
      }
      if (line.kind === "VARIANT") {
        const piece = product.pieces.find((p) => p.id === line.pieceId);
        if (!piece) return null;
        return {
          key,
          line,
          quantity: 1,
          price: product.priceToman,
          max: 1,
          label: product.name,
          href: encodeSitePath(`/product/${product.slug}`),
          cover: piece.imageUrl
            ? { id: piece.id, url: piece.imageUrl, alt: piece.name, kind: "IMAGE" as const }
            : coverMedia(product),
          sub: piece.name,
        };
      }
      const sku = product.skus.find((s) => s.id === line.skuId);
      if (!sku) return null;
      return {
        key,
        line,
        quantity: line.quantity,
        price: product.priceToman,
        max: isCraftingLine(line) ? CRAFTING_MAX_QTY : Math.max(1, sku.stock),
        label: product.name,
        href: encodeSitePath(`/product/${product.slug}`),
        cover: sku.imageUrl
          ? { id: sku.id, url: sku.imageUrl, alt: sku.label ?? product.name, kind: "IMAGE" as const }
          : coverMedia(product),
        sub: sku.label || product.subtitle,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  const catalogReady =
    (productIds.length === 0 || products.isSuccess) && (collectionIds.length === 0 || collections.isSuccess);
  const staleKeys = catalogReady
    ? items
        .filter((line) => !lines.some((row) => row.key === cartLineKey(line)))
        .map(cartLineKey)
        .join(",")
    : "";
  useEffect(() => {
    if (!staleKeys) return;
    for (const key of staleKeys.split(",")) remove(key);
  }, [staleKeys, remove]);

  type CartRow = (typeof lines)[number];
  const regularRows = lines.filter((row) => !isCraftingLine(row.line));
  const craftingRows = lines.filter((row) => isCraftingLine(row.line));
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

  function renderLines(rows: CartRow[]) {
    return (
      <ul className="cart-lines">
        {rows.map((row) => (
          <li className="cart-line" key={row.key}>
            {row.cover?.kind === "VIDEO" ? (
              <button
                type="button"
                className="cart-thumb"
                onClick={() => setStory(row.cover)}
                aria-label={`پخش ویدیو ${row.label}`}
              >
                <VideoPoster item={row.cover} />
              </button>
            ) : (
              <Link href={row.href} className="cart-thumb">
                {row.cover ? <ShopImage src={row.cover.url} alt={row.label} sizes="84px" /> : null}
              </Link>
            )}
            <div className="cart-line-main">
              <Link href={row.href} className="cart-name">
                {row.label}
              </Link>
              <p className="cart-sub">{row.sub}</p>
              <p className="cart-unit">
                واحد: <Price toman={row.price} size="sm" />
              </p>
            </div>
            <div className="cart-line-controls">
              {row.line.kind === "STANDARD" ? (
                <QtyStepper
                  value={row.quantity}
                  onChange={(next) => setQty(row.key, next)}
                  min={1}
                  max={row.max}
                  label={`تعداد ${row.label}`}
                  size="sm"
                />
              ) : (
                <p className="cart-sub">× {formatNumberFa(row.quantity)}</p>
              )}
              <p className="cart-total">
                <Price toman={row.price * row.quantity} />
              </p>
              <button type="button" className="icon-button" onClick={() => remove(row.key)}>
                <TrashIcon />
                <span className="sr-only">حذف {row.label} از سبد</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  if (!ready) {
    return (
      <div aria-busy="true">
        <CartEmptyHold />
        <div className="cart-pending">
          <div className="section-head">
            <h1 className="section-title">طومار سبد</h1>
          </div>
          <div className="cart-layout">
            <section className="ledger panel">
              <CartLineHold />
            </section>
            <CartSummaryHold />
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return <CartEmptyHold />;
  }

  const loading = products.isLoading || collections.isLoading;

  return (
    <>
      <div className="section-head">
        <h1 className="section-title">طومار سبد</h1>
        {lines.length > 0 ? <p className="result-count">{formatNumberFa(count)} قلم</p> : null}
      </div>

      <div className="cart-layout">
        <section className="ledger panel" aria-label="کالاهای سبد">
          {loading ? (
            <div aria-busy="true">
              {Array.from({ length: items.length }).map((_, i) => (
                <CartLineHold key={i} />
              ))}
            </div>
          ) : products.isError || collections.isError ? (
            <p className="notice">سبد خوانده نشد؛ کمی بعد دوباره تلاش کنید.</p>
          ) : (
            <>
              {regularRows.length > 0 && craftingRows.length > 0 ? (
                <h2 className="cart-group-title">کالاهای موجود</h2>
              ) : null}
              {regularRows.length > 0 ? renderLines(regularRows) : null}
              {craftingRows.length > 0 ? (
                <div className="cart-crafting">
                  <h2 className="cart-group-title cart-group-title--crafting">سفارش ساخت</h2>
                  <p className="crafting-note">
                    این کالاها الان در قفسه نیستند و پس از پرداخت برایتان ساخته می‌شوند. ساخت حدود{" "}
                    <strong className="crafting-days">{formatNumberFa(craftingDays)}</strong> روز طول می‌کشد
                    {regularRows.length > 0 ? " و کالاهای موجود هم همراه آن‌ها، با هم ارسال می‌شوند." : " و پس از آن ارسال می‌شود."}
                  </p>
                  {renderLines(craftingRows)}
                </div>
              ) : null}
            </>
          )}
        </section>

        <aside className="summary panel" aria-label="جمع سبد">
          <h2>جمع‌بندی</h2>
          <dl className="summary-rows">
            <div>
              <dt>جمع کالاها</dt>
              <dd>
                <Price toman={subtotal} />
              </dd>
            </div>
            {craftingRows.length > 0 ? (
              <div>
                <dt>زمان ساخت</dt>
                <dd>حدود {formatNumberFa(craftingDays)} روز</dd>
              </div>
            ) : null}
            <div>
              <dt>هزینهٔ ارسال</dt>
              <dd className="summary-muted">در گام بعد</dd>
            </div>
          </dl>
          <p className="summary-total">
            <span>مبلغ فعلی</span>
            <Price toman={subtotal} size="lg" />
          </p>
          <Link href="/checkout" className="wax-seal summary-cta">
            ادامه به ثبت سفارش
          </Link>
          <Link href="/shop" className="link-button">
            ادامهٔ خرید
          </Link>
        </aside>
      </div>
      {story ? <StoryPlayer item={story} alt={story.alt} onClose={() => setStory(null)} /> : null}
    </>
  );
}
