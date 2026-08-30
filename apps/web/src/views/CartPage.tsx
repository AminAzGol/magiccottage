"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { api } from "../lib/api";
import { Price } from "../components/Price";
import { QtyStepper } from "../components/QtyStepper";
import { TrashIcon } from "../components/Icons";
import { ShopImage } from "../components/ShopImage";
import { useCart, useCartReady } from "../lib/cart";
import type { Paginated, ProductCard } from "../lib/types";

export function CartPage() {
  const ready = useCartReady();
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);

  const products = useQuery({
    queryKey: ["products", "cart", items.map((i) => i.productId).join(",")],
    queryFn: () => {
      const ids = items.map((i) => i.productId).join(",");
      return api<Paginated<ProductCard>>(`/products?ids=${encodeURIComponent(ids)}&pageSize=48`);
    },
    enabled: items.length > 0,
  });

  const byId = new Map((products.data?.items ?? []).map((p) => [p.id, p]));
  const lines = items
    .map((line) => {
      const product = byId.get(line.productId);
      return product ? { ...line, product } : null;
    })
    .filter((row): row is { productId: string; quantity: number; product: ProductCard } => Boolean(row));

  // Products removed from the catalogue would otherwise linger as invisible rows
  // that still inflate the header badge.
  const staleIds = products.isSuccess
    ? items
        .filter((line) => !byId.has(line.productId))
        .map((line) => line.productId)
        .join(",")
    : "";
  useEffect(() => {
    if (!staleIds) return;
    for (const id of staleIds.split(",")) remove(id);
  }, [staleIds, remove]);

  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.product.priceToman * line.quantity, 0);

  if (!ready) {
    return (
      <div className="cart-layout" aria-busy="true">
        <section className="ledger panel">
          <div>
            {Array.from({ length: 2 }).map((_, i) => (
              <div className="cart-line" key={i}>
                <span className="skeleton-block cart-thumb" />
                <div className="cart-line-main">
                  <span className="skeleton-line" style={{ width: "70%", height: 16 }} />
                  <span className="skeleton-line" style={{ width: "40%" }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="empty-state">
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

  return (
    <>
      <div className="section-head">
        <h1 className="section-title">طومار سبد</h1>
        {lines.length > 0 ? <p className="result-count">{formatNumberFa(count)} قلم</p> : null}
      </div>

      <div className="cart-layout">
        <section className="ledger panel" aria-label="کالاهای سبد">
          {products.isLoading ? (
            <div aria-busy="true">
              {Array.from({ length: items.length }).map((_, i) => (
                <div className="cart-line" key={i}>
                  <span className="skeleton-block cart-thumb" />
                  <div className="cart-line-main">
                    <span className="skeleton-line" style={{ width: "70%", height: 16 }} />
                    <span className="skeleton-line" style={{ width: "40%" }} />
                  </div>
                </div>
              ))}
            </div>
          ) : products.isError ? (
            <p className="notice">سبد خوانده نشد؛ کمی بعد دوباره تلاش کنید.</p>
          ) : (
            <ul className="cart-lines">
              {lines.map((line) => (
                <li className="cart-line" key={line.productId}>
                  <Link href={`/product/${line.product.slug}`} className="cart-thumb">
                    {line.product.images[0] ? (
                      <ShopImage
                        src={line.product.images[0].url}
                        alt={line.product.images[0].alt || line.product.name}
                        sizes="84px"
                      />
                    ) : null}
                  </Link>
                  <div className="cart-line-main">
                    <Link href={`/product/${line.product.slug}`} className="cart-name">
                      {line.product.name}
                    </Link>
                    <p className="cart-sub">{line.product.subtitle}</p>
                    <p className="cart-unit">
                      واحد: <Price toman={line.product.priceToman} size="sm" />
                    </p>
                  </div>
                  <div className="cart-line-controls">
                    <QtyStepper
                      value={line.quantity}
                      onChange={(next) => setQty(line.productId, next)}
                      min={1}
                      max={Math.max(1, line.product.stock)}
                      label={`تعداد ${line.product.name}`}
                      size="sm"
                    />
                    <p className="cart-total">
                      <Price toman={line.product.priceToman * line.quantity} />
                    </p>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => remove(line.productId)}
                    >
                      <TrashIcon />
                      <span className="sr-only">حذف {line.product.name} از سبد</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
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
    </>
  );
}
