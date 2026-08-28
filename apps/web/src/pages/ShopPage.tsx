import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { api } from "../lib/api";
import { ItemCard } from "../components/ItemCard";
import type { Category, Paginated, ProductCard, Tag } from "../lib/types";

export function ShopPage() {
  const { categorySlug } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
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

  function update(next: Record<string, string>) {
    const copy = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) copy.set(key, value);
      else copy.delete(key);
    }
    if (!("page" in next)) copy.delete("page");
    setParams(copy);
  }

  return (
    <div className="shop-layout">
      <div>
        <h1 className="section-title" style={{ marginTop: 0 }}>
          {categories.data?.find((c) => c.slug === categorySlug)?.name ?? "همهٔ قفسه‌ها"}
        </h1>
        {products.isLoading ? (
          <div className="skeleton-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton" />
            ))}
          </div>
        ) : products.data?.items.length ? (
          <div className="card-grid">
            {products.data.items.map((product) => (
              <ItemCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <p className="empty">چیزی در این قفسه پیدا نشد.</p>
        )}
        {(products.data?.pageCount ?? 0) > 1 ? (
          <div className="admin-actions" style={{ marginTop: 18 }}>
            {Array.from({ length: products.data!.pageCount }, (_, i) => (
              <button
                key={i}
                className="wax-seal"
                type="button"
                onClick={() => update({ page: String(i + 1) })}
              >
                {i + 1}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <aside className="filter-panel panel">
        <h2>پالایش</h2>
        <label>
          جستجو
          <input value={q} onChange={(e) => update({ q: e.target.value })} />
        </label>
        <label>
          دسته
          <select
            value={categorySlug ?? ""}
            onChange={(e) => navigate(e.target.value ? `/shop/${e.target.value}` : "/shop")}
          >
            <option value="">همه</option>
            {(categories.data ?? []).map((category) => (
              <option key={category.id} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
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
        <label>
          مرتب‌سازی
          <select value={sort} onChange={(e) => update({ sort: e.target.value })}>
            <option value="newest">تازه‌ترین</option>
            <option value="price-asc">ارزان‌تر</option>
            <option value="price-desc">گران‌تر</option>
            <option value="name">نام</option>
          </select>
        </label>
        <label>
          حداقل قیمت (تومان)
          <input value={minPrice} onChange={(e) => update({ minPrice: e.target.value })} />
        </label>
        <label>
          حداکثر قیمت (تومان)
          <input value={maxPrice} onChange={(e) => update({ maxPrice: e.target.value })} />
        </label>
      </aside>
    </div>
  );
}
