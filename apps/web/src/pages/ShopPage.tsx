import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { digitsOnly, formatNumberFa } from "@magic-cottage/shared";
import { api } from "../lib/api";
import { ProductTile, TileSkeleton } from "../components/ProductTile";
import { ChevronIcon, FilterIcon } from "../components/Icons";
import type { Category, Paginated, ProductCard, Tag } from "../lib/types";

const SORT_LABELS: Record<string, string> = {
  newest: "تازه‌ترین",
  "price-asc": "ارزان‌ترین",
  "price-desc": "گران‌ترین",
  name: "بر اساس نام",
};

export function ShopPage() {
  const { categorySlug } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = params.get("q") ?? "";
  const tag = params.get("tag") ?? "";
  const sort = params.get("sort") ?? "newest";
  const minPrice = params.get("minPrice") ?? "";
  const maxPrice = params.get("maxPrice") ?? "";
  const page = params.get("page") ?? "1";

  const query = new URLSearchParams();
  if (categorySlug) query.set("category", categorySlug);
  if (q) query.set("q", q);
  if (tag) query.set("tag", tag);
  if (sort) query.set("sort", sort);
  if (minPrice) query.set("minPrice", minPrice);
  if (maxPrice) query.set("maxPrice", maxPrice);
  query.set("page", page);
  query.set("pageSize", "12");

  const products = useQuery({
    queryKey: ["products", query.toString()],
    queryFn: () => api<Paginated<ProductCard>>(`/products?${query}`),
  });
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => api<Category[]>("/categories") });
  const tags = useQuery({ queryKey: ["tags"], queryFn: () => api<Tag[]>("/tags") });

  function update(next: Record<string, string>, replace = false) {
    const copy = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) copy.set(key, value);
      else copy.delete(key);
    }
    if (!("page" in next)) copy.delete("page");
    setParams(copy, { replace });
  }

  // Typing should not push a history entry or refetch on every keystroke.
  const [searchDraft, setSearchDraft] = useState(q);
  useEffect(() => setSearchDraft(q), [q]);
  useEffect(() => {
    if (searchDraft === q) return;
    const timer = setTimeout(() => {
      const copy = new URLSearchParams(params);
      if (searchDraft) copy.set("q", searchDraft);
      else copy.delete("q");
      copy.delete("page");
      setParams(copy, { replace: true });
    }, 400);
    return () => clearTimeout(timer);
  }, [searchDraft, q, params, setParams]);

  const category = categories.data?.find((c) => c.slug === categorySlug);
  const title = category?.name ?? "همهٔ قفسه‌ها";
  const total = products.data?.total ?? 0;
  const pageCount = products.data?.pageCount ?? 0;
  const current = Number(page);

  const chips = [
    category ? { key: "category", label: category.name, clear: () => navigate("/shop") } : null,
    q ? { key: "q", label: `«${q}»`, clear: () => update({ q: "" }) } : null,
    tag
      ? {
          key: "tag",
          label: tags.data?.find((t) => t.slug === tag)?.name ?? tag,
          clear: () => update({ tag: "" }),
        }
      : null,
    minPrice ? { key: "min", label: `از ${formatNumberFa(Number(minPrice))} تومان`, clear: () => update({ minPrice: "" }) } : null,
    maxPrice ? { key: "max", label: `تا ${formatNumberFa(Number(maxPrice))} تومان`, clear: () => update({ maxPrice: "" }) } : null,
    sort !== "newest" ? { key: "sort", label: SORT_LABELS[sort], clear: () => update({ sort: "" }) } : null,
  ].filter((chip): chip is { key: string; label: string; clear: () => void } => Boolean(chip));

  function clearAll() {
    setParams(new URLSearchParams());
    if (categorySlug) navigate("/shop");
  }

  function goToPage(next: number) {
    update({ page: String(next) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="shop-layout">
      <aside className={`filter-panel panel${filtersOpen ? " is-open" : ""}`}>
        <button
          type="button"
          className="filter-toggle"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <FilterIcon />
          پالایش و مرتب‌سازی
          {chips.length > 0 ? <span className="filter-badge">{formatNumberFa(chips.length)}</span> : null}
          <ChevronIcon className="filter-chevron" />
        </button>
        <div className="filter-body">
          <h2 className="filter-heading">پالایش</h2>
          <label className="form-row">
            جستجو
            <input
              type="search"
              value={searchDraft}
              placeholder="نام کالا…"
              onChange={(e) => setSearchDraft(e.target.value)}
            />
          </label>
          <label className="form-row">
            دسته
            <select
              value={categorySlug ?? ""}
              onChange={(e) => navigate(e.target.value ? `/shop/${e.target.value}` : "/shop")}
            >
              <option value="">همه</option>
              {(categories.data ?? []).map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="form-row">
            برچسب
            <select value={tag} onChange={(e) => update({ tag: e.target.value })}>
              <option value="">همه</option>
              {(tags.data ?? []).map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="form-row">
            مرتب‌سازی
            <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
              {Object.entries(SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="price-range">
            <legend>محدودهٔ قیمت (تومان)</legend>
            <div>
              <input
                inputMode="numeric"
                placeholder="از"
                aria-label="حداقل قیمت به تومان"
                value={minPrice}
                onChange={(e) => update({ minPrice: digitsOnly(e.target.value, 12) })}
              />
              <span aria-hidden="true">—</span>
              <input
                inputMode="numeric"
                placeholder="تا"
                aria-label="حداکثر قیمت به تومان"
                value={maxPrice}
                onChange={(e) => update({ maxPrice: digitsOnly(e.target.value, 12) })}
              />
            </div>
          </fieldset>
          {chips.length > 0 ? (
            <button type="button" className="link-button" onClick={clearAll}>
              پاک کردن همهٔ پالایش‌ها
            </button>
          ) : null}
        </div>
      </aside>

      <div className="shop-results">
        <div className="section-head">
          <h1 className="section-title">{title}</h1>
          {!products.isLoading && !products.isError ? (
            <p className="result-count">{formatNumberFa(total)} قلم</p>
          ) : null}
        </div>

        {category?.description ? <p className="shop-intro">{category.description}</p> : null}

        {chips.length > 0 ? (
          <ul className="chip-row">
            {chips.map((chip) => (
              <li key={chip.key}>
                <button type="button" className="chip" onClick={chip.clear}>
                  {chip.label}
                  <span aria-hidden="true">×</span>
                  <span className="sr-only">حذف این پالایش</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {products.isError ? (
          <p className="notice">قفسه باز نشد؛ کمی بعد دوباره تلاش کنید.</p>
        ) : products.isLoading ? (
          <div className="tile-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <TileSkeleton key={i} />
            ))}
          </div>
        ) : products.data?.items.length ? (
          <div className="tile-grid">
            {products.data.items.map((product, index) => (
              <ProductTile key={product.id} product={product} eager={index < 4} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p className="empty-state-mark" aria-hidden="true">
              ✦
            </p>
            <p>چیزی در این قفسه پیدا نشد.</p>
            {chips.length > 0 ? (
              <button type="button" className="wax-seal" onClick={clearAll}>
                پاک کردن پالایش‌ها
              </button>
            ) : null}
          </div>
        )}

        {pageCount > 1 ? (
          <nav className="pager" aria-label="صفحه‌بندی">
            <button
              type="button"
              className="pager-step"
              disabled={current <= 1}
              onClick={() => goToPage(current - 1)}
            >
              پیشین
            </button>
            <ul>
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((number) => (
                <li key={number}>
                  <button
                    type="button"
                    className={`pager-page${number === current ? " is-current" : ""}`}
                    aria-current={number === current ? "page" : undefined}
                    onClick={() => goToPage(number)}
                  >
                    {formatNumberFa(number)}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="pager-step"
              disabled={current >= pageCount}
              onClick={() => goToPage(current + 1)}
            >
              بعدی
            </button>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
