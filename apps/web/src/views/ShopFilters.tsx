"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatNumberFa } from "@magic-cottage/shared";
import { ChevronIcon, FilterIcon, SearchIcon } from "../components/Icons";
import { PriceRangePicker } from "../components/PriceRangePicker";
import { RadioCards } from "../components/RadioCards";
import { parseShopSearchParams, shopFilterCount, shopHref, type ShopSearch } from "../lib/shop-query";

const SORT_OPTIONS = [
  { value: "newest", label: "تازه‌ترین" },
  { value: "price-asc", label: "ارزان‌ترین" },
  { value: "price-desc", label: "گران‌ترین" },
  { value: "name", label: "بر اساس نام" },
];

export function ShopFilters({
  pathname,
  search,
  chipCount,
  priceBounds,
}: {
  pathname: string;
  search: ShopSearch;
  chipCount: number;
  priceBounds: { min: number; max: number };
}) {
  const router = useRouter();
  const searchId = useId();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [stockPending, startStockTransition] = useTransition();
  const [stockOverride, setStockOverride] = useState<boolean | null>(null);
  const stockOn = stockOverride ?? search.inStock === "true";
  const [searchDraft, setSearchDraft] = useState(search.q);
  const [range, setRange] = useState(() => ({
    min: Number(search.minPrice) || priceBounds.min,
    max: Number(search.maxPrice) || priceBounds.max,
  }));

  useEffect(() => setSearchDraft(search.q), [search.q]);
  useEffect(() => {
    if (stockOverride === null) return;
    if ((search.inStock === "true") === stockOverride) setStockOverride(null);
  }, [search.inStock, stockOverride]);
  useEffect(() => {
    const next = {
      min: Number(search.minPrice) || priceBounds.min,
      max: Number(search.maxPrice) || priceBounds.max,
    };
    setRange((prev) => (prev.min === next.min && prev.max === next.max ? prev : next));
  }, [search.minPrice, search.maxPrice, priceBounds.min, priceBounds.max]);

  useEffect(() => {
    if (searchDraft === search.q) return;
    const timer = setTimeout(() => {
      router.replace(shopHref(pathname, search, { q: searchDraft, page: "1" }), { scroll: false });
    }, 400);
    return () => clearTimeout(timer);
  }, [searchDraft, search, pathname, router]);

  useEffect(() => {
    const nextMin = range.min <= priceBounds.min ? "" : String(range.min);
    const nextMax = range.max >= priceBounds.max ? "" : String(range.max);
    if (nextMin === search.minPrice && nextMax === search.maxPrice) return;
    const timer = setTimeout(() => {
      router.replace(shopHref(pathname, search, { minPrice: nextMin, maxPrice: nextMax, page: "1" }), {
        scroll: false,
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [range, priceBounds, search, pathname, router]);

  function go(next: Partial<ShopSearch>) {
    router.push(shopHref(pathname, search, { ...next, page: "1" }), { scroll: false });
  }

  function toggleStock() {
    if (stockPending) return;
    const next = !stockOn;
    setStockOverride(next);
    startStockTransition(() => {
      go({ inStock: next ? "true" : "" });
    });
  }

  return (
    <aside className={`filter-panel panel${filtersOpen ? " is-open" : ""}`}>
      <button
        type="button"
        className="filter-toggle"
        aria-expanded={filtersOpen}
        onClick={() => setFiltersOpen((open) => !open)}
      >
        <FilterIcon />
        <span className="filter-toggle-label">پالایش و مرتب‌سازی</span>
        {chipCount > 0 ? <span className="filter-badge">{formatNumberFa(chipCount)}</span> : null}
        <ChevronIcon className="filter-chevron" />
      </button>
      <button
        type="button"
        className={`stock-toggle stock-toggle--bar${stockOn ? " is-on" : ""}${stockPending ? " is-loading" : ""}`}
        aria-pressed={stockOn}
        aria-busy={stockPending}
        disabled={stockPending}
        onClick={toggleStock}
      >
        <span className="stock-toggle-label">فقط کالاهای موجود</span>
        <span className="stock-toggle-knob" aria-hidden="true" />
      </button>
      <div className="filter-body">
        <h2 className="filter-heading">پالایش</h2>
        <button
          type="button"
          className={`stock-toggle${stockOn ? " is-on" : ""}${stockPending ? " is-loading" : ""}`}
          aria-pressed={stockOn}
          aria-busy={stockPending}
          disabled={stockPending}
          onClick={toggleStock}
        >
          <span className="stock-toggle-label">فقط کالاهای موجود</span>
          <span className="stock-toggle-knob" aria-hidden="true" />
        </button>
        <label className="form-row" htmlFor={searchId}>
          جستجو
          <span className="field-shell">
            <SearchIcon className="field-shell-icon" />
            <input
              id={searchId}
              type="search"
              value={searchDraft}
              placeholder="نام یا شمارهٔ کالا…"
              onChange={(e) => setSearchDraft(e.target.value)}
            />
          </span>
        </label>
        <RadioCards
          legend="مرتب‌سازی"
          value={search.sort}
          options={SORT_OPTIONS}
          onChange={(sort) => go({ sort })}
        />
        <PriceRangePicker
          min={priceBounds.min}
          max={priceBounds.max}
          valueMin={range.min}
          valueMax={range.max}
          onChange={(min, max) => setRange({ min, max })}
        />
        {chipCount > 0 ? (
          <button type="button" className="link-button" onClick={() => router.push("/shop")}>
            پاک کردن همهٔ پالایش‌ها
          </button>
        ) : null}
      </div>
    </aside>
  );
}

export function ShopFiltersFromUrl({
  priceBounds,
}: {
  priceBounds: { min: number; max: number };
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const search = parseShopSearchParams(params);
  const categorySlug = pathname.match(/^\/shop\/([^/]+)/)?.[1];
  const subcategorySlug = pathname.match(/^\/shop\/[^/]+\/([^/]+)/)?.[1];

  return (
    <ShopFilters
      pathname={pathname}
      search={search}
      chipCount={shopFilterCount(search, subcategorySlug ?? categorySlug)}
      priceBounds={priceBounds}
    />
  );
}
