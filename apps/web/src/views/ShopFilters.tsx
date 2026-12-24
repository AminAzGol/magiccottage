"use client";

import { useEffect, useId, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatNumberFa } from "@magic-cottage/shared";
import { ChevronIcon, FilterIcon, SearchIcon } from "../components/Icons";
import { PriceRangePicker } from "../components/PriceRangePicker";
import { RadioCards } from "../components/RadioCards";
import { SearchSelect } from "../components/SearchSelect";
import { parseShopSearchParams, shopFilterCount, shopHref, type ShopSearch } from "../lib/shop-query";
import type { Category, Tag } from "../lib/types";

const SORT_OPTIONS = [
  { value: "newest", label: "تازه‌ترین" },
  { value: "price-asc", label: "ارزان‌ترین" },
  { value: "price-desc", label: "گران‌ترین" },
  { value: "name", label: "بر اساس نام" },
];

export function ShopFilters({
  pathname,
  search,
  categorySlug,
  categories,
  tags,
  chipCount,
  priceBounds,
}: {
  pathname: string;
  search: ShopSearch;
  categorySlug?: string;
  categories: Category[];
  tags: Tag[];
  chipCount: number;
  priceBounds: { min: number; max: number };
}) {
  const router = useRouter();
  const searchId = useId();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState(search.q);
  const [range, setRange] = useState(() => ({
    min: Number(search.minPrice) || priceBounds.min,
    max: Number(search.maxPrice) || priceBounds.max,
  }));

  useEffect(() => setSearchDraft(search.q), [search.q]);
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

  function goCategory(slug: string) {
    router.push(shopHref(slug ? `/shop/${slug}` : "/shop", search, { page: "1" }), { scroll: false });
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
        پالایش و مرتب‌سازی
        {chipCount > 0 ? <span className="filter-badge">{formatNumberFa(chipCount)}</span> : null}
        <ChevronIcon className="filter-chevron" />
      </button>
      <button
        type="button"
        className={`stock-toggle stock-toggle--bar${search.inStock === "true" ? " is-on" : ""}`}
        aria-pressed={search.inStock === "true"}
        onClick={() => go({ inStock: search.inStock === "true" ? "" : "true" })}
      >
        <span className="stock-toggle-knob" aria-hidden="true" />
        فقط کالاهای موجود
      </button>
      <div className="filter-body">
        <h2 className="filter-heading">پالایش</h2>
        <button
          type="button"
          className={`stock-toggle${search.inStock === "true" ? " is-on" : ""}`}
          aria-pressed={search.inStock === "true"}
          onClick={() => go({ inStock: search.inStock === "true" ? "" : "true" })}
        >
          <span className="stock-toggle-knob" aria-hidden="true" />
          فقط کالاهای موجود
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
        <div className="form-row">
          <span>دسته</span>
          <SearchSelect
            value={categorySlug ?? ""}
            emptyLabel="همهٔ دسته‌ها"
            placeholder="همهٔ دسته‌ها"
            searchPlaceholder="جستجوی دسته…"
            options={categories
              .filter((item) => item.kind !== "LEGACY_THEME" && item.kind !== "SUBCATEGORY")
              .map((item) => ({ value: item.slug, label: item.name }))}
            onChange={goCategory}
          />
        </div>
        <div className="form-row">
          <span>سبک ساخت</span>
          <SearchSelect
            value={search.craft}
            emptyLabel="همهٔ سبک‌ها"
            placeholder="همهٔ سبک‌ها"
            searchPlaceholder="سبک ساخت…"
            options={[
              { value: "sculpted", label: "برجسته / حجمی" },
              { value: "hand-painted", label: "نقاشی دست" },
            ]}
            onChange={(craft) => go({ craft })}
          />
        </div>
        <div className="form-row">
          <span>برچسب</span>
          <SearchSelect
            value={search.tag}
            emptyLabel="همهٔ برچسب‌ها"
            placeholder="همهٔ برچسب‌ها"
            searchPlaceholder="جستجوی برچسب…"
            options={tags.map((item) => ({ value: item.slug, label: item.name }))}
            onChange={(tag) => go({ tag })}
          />
        </div>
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
  categories,
  tags,
  priceBounds,
}: {
  categories: Category[];
  tags: Tag[];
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
      categorySlug={categorySlug}
      categories={categories}
      tags={tags}
      chipCount={shopFilterCount(search, subcategorySlug ?? categorySlug)}
      priceBounds={priceBounds}
    />
  );
}
