"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatNumberFa } from "@magic-cottage/shared";
import { ProductTile, TileSkeleton } from "./ProductTile";
import type { Paginated, ProductCard } from "../lib/types";

const STORE_PREFIX = "cottage-shop-infinite:";

type StoredGrid = {
  items: ProductCard[];
  page: number;
  pageCount: number;
  scrollY: number;
};

function storeKey(query: string, startPage: number) {
  return `${STORE_PREFIX}${query}|${startPage}`;
}

function readStored(key: string): StoredGrid | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredGrid;
    if (!Array.isArray(parsed.items) || typeof parsed.page !== "number") return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStored(key: string, value: StoredGrid) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or quota */
  }
}

export function ShopInfiniteGrid({
  initial,
  query,
  hideEyebrowSlugs = [],
}: {
  initial: Paginated<ProductCard>;
  query: string;
  hideEyebrowSlugs?: string[];
}) {
  const startPage = initial.page || 1;
  const key = useMemo(() => storeKey(query, startPage), [query, startPage]);
  const [items, setItems] = useState(initial.items);
  const [page, setPage] = useState(startPage);
  const [pageCount, setPageCount] = useState(initial.pageCount);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef(false);
  const restoredRef = useRef(false);

  const hasMore = page < pageCount;

  useEffect(() => {
    const stored = readStored(key);
    if (!stored || stored.items.length <= initial.items.length) return;
    restoredRef.current = true;
    setItems(stored.items);
    setPage(stored.page);
    setPageCount(stored.pageCount || initial.pageCount);
    const top = stored.scrollY;
    const restore = () => window.scrollTo({ top, behavior: "instant" });
    requestAnimationFrame(() => {
      restore();
      window.setTimeout(restore, 0);
    });
  }, [key, initial.items.length, initial.pageCount]);

  useEffect(() => {
    writeStored(key, { items, page, pageCount, scrollY: window.scrollY });
  }, [items, key, page, pageCount]);

  useEffect(() => {
    const onScroll = () => {
      writeStored(key, { items, page, pageCount, scrollY: window.scrollY });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [items, key, page, pageCount]);

  const loadMore = useCallback(async () => {
    if (loadingRef.current || page >= pageCount) return;
    loadingRef.current = true;
    setLoading(true);
    setFailed(false);
    const nextPage = page + 1;
    try {
      const params = new URLSearchParams(query);
      params.set("page", String(nextPage));
      const res = await fetch(`/api/products?${params}`, { headers: { accept: "application/json" } });
      if (!res.ok) throw new Error("load failed");
      const data = (await res.json()) as Paginated<ProductCard>;
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...data.items.filter((item) => !seen.has(item.id))];
      });
      setPage(data.page || nextPage);
      setPageCount(data.pageCount || pageCount);
    } catch {
      setFailed(true);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [page, pageCount, query]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || failed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: "480px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [failed, hasMore, loadMore]);

  return (
    <>
      <div className="tile-grid">
        {items.map((product, index) => (
          <ProductTile
            key={product.id}
            product={product}
            eager={index < 2 && !restoredRef.current}
            hideEyebrowSlugs={hideEyebrowSlugs}
          />
        ))}
        {loading
          ? Array.from({ length: 4 }, (_, index) => <TileSkeleton key={`more-${index}`} />)
          : null}
      </div>
      <div className="shop-infinite" ref={sentinelRef}>
        {hasMore ? (
          <>
            <p className="shop-infinite-status" aria-live="polite">
              {loading
                ? "در حال آوردن کالاهای بیشتر…"
                : failed
                  ? "بارگذاری خودکار انجام نشد."
                  : `${formatNumberFa(items.length)} قلم تا اینجا`}
            </p>
            <button type="button" className="wax-seal shop-infinite-more" onClick={() => void loadMore()} disabled={loading}>
              {failed ? "تلاش دوباره" : "کالاهای بیشتر"}
            </button>
            <noscript>
              <a
                href={`?${(() => {
                  const params = new URLSearchParams(query);
                  params.set("page", String(page + 1));
                  return params.toString();
                })()}`}
              >
                صفحه بعد
              </a>
            </noscript>
          </>
        ) : items.length ? (
          <p className="shop-infinite-status" aria-live="polite">
            همهٔ کالاهای این قفسه نمایش داده شد.
          </p>
        ) : null}
      </div>
    </>
  );
}
