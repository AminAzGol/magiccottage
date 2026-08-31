import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { ProductTile } from "../components/ProductTile";
import { CollectionCardLink } from "../components/CollectionCardLink";
import { ShopFilters } from "./ShopFilters";
import { shopHref, type ShopSearch } from "../lib/shop-query";
import type { Category, CollectionCard, Paginated, ProductCard, Tag } from "../lib/types";

const SORT_LABELS: Record<string, string> = {
  newest: "تازه‌ترین",
  "price-asc": "ارزان‌ترین",
  "price-desc": "گران‌ترین",
  name: "بر اساس نام",
};

export function ShopPage({
  categorySlug,
  search,
  categories,
  tags,
  products,
  collections,
  priceBounds,
}: {
  categorySlug?: string;
  search: ShopSearch;
  categories: Category[];
  tags: Tag[];
  products: Paginated<ProductCard> | null;
  collections: CollectionCard[];
  priceBounds: { min: number; max: number };
}) {
  const pathname = categorySlug ? `/shop/${categorySlug}` : "/shop";
  const category = categories.find((item) => item.slug === categorySlug);
  const title = category?.name ?? "همهٔ قفسه‌ها";
  const total = products?.total ?? 0;
  const pageCount = products?.pageCount ?? 0;
  const current = Number(search.page) || 1;
  const needle = search.q.trim().toLowerCase();
  const visibleCollections = collections.filter((collection) => {
    if (category && collection.shelf.slug !== category.slug) return false;
    if (
      needle &&
      !`${collection.name} ${collection.description ?? ""} ${collection.shelf.name}`.toLowerCase().includes(needle)
    ) {
      return false;
    }
    return true;
  });
  const hasProducts = Boolean(products?.items.length);
  const hasCollections = visibleCollections.length > 0;

  const chips = [
    category
      ? { key: "category", label: category.name, href: shopHref("/shop", { ...search, page: "1" }) }
      : null,
    search.q
      ? { key: "q", label: `«${search.q}»`, href: shopHref(pathname, search, { q: "", page: "1" }) }
      : null,
    search.tag
      ? {
          key: "tag",
          label: tags.find((item) => item.slug === search.tag)?.name ?? search.tag,
          href: shopHref(pathname, search, { tag: "", page: "1" }),
        }
      : null,
    search.minPrice || search.maxPrice
      ? {
          key: "price",
          label:
            search.minPrice && search.maxPrice
              ? `${formatNumberFa(Number(search.minPrice))} تا ${formatNumberFa(Number(search.maxPrice))} تومان`
              : search.minPrice
                ? `از ${formatNumberFa(Number(search.minPrice))} تومان`
                : `تا ${formatNumberFa(Number(search.maxPrice))} تومان`,
          href: shopHref(pathname, search, { minPrice: "", maxPrice: "", page: "1" }),
        }
      : null,
    search.sort !== "newest"
      ? {
          key: "sort",
          label: SORT_LABELS[search.sort],
          href: shopHref(pathname, search, { sort: "newest", page: "1" }),
        }
      : null,
  ].filter((chip): chip is { key: string; label: string; href: string } => Boolean(chip));

  return (
    <div className="shop-layout">
      <ShopFilters
        pathname={pathname}
        search={search}
        categorySlug={categorySlug}
        categories={categories}
        tags={tags}
        chipCount={chips.length}
        priceBounds={priceBounds}
      />

      <div className="shop-results">
        <div className="section-head">
          <h1 className="section-title">{title}</h1>
          {products || hasCollections ? (
            <p className="result-count">
              {hasCollections ? `${formatNumberFa(visibleCollections.length)} مجموعه` : null}
              {hasCollections && products ? " · " : null}
              {products ? `${formatNumberFa(total)} قلم` : null}
            </p>
          ) : null}
        </div>

        {category?.description ? <p className="shop-intro">{category.description}</p> : null}

        {chips.length > 0 ? (
          <ul className="chip-row">
            {chips.map((chip) => (
              <li key={chip.key}>
                <Link href={chip.href} className="chip" scroll={false}>
                  {chip.label}
                  <span aria-hidden="true">×</span>
                  <span className="sr-only">حذف این پالایش</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        {hasCollections ? (
          <section className="shop-collections" aria-labelledby="shop-collections-title">
            <h2 className="shop-subhead" id="shop-collections-title">
              مجموعه‌ها
            </h2>
            <div className="collection-grid">
              {visibleCollections.map((collection) => (
                <CollectionCardLink key={collection.id} collection={collection} />
              ))}
            </div>
          </section>
        ) : null}

        {products === null ? (
          <p className="notice">قفسه باز نشد؛ کمی بعد دوباره تلاش کنید.</p>
        ) : hasProducts ? (
          <section className="shop-products" aria-labelledby="shop-products-title">
            {hasCollections ? (
              <h2 className="shop-subhead" id="shop-products-title">
                کالاها
              </h2>
            ) : (
              <h2 className="sr-only" id="shop-products-title">
                کالاها
              </h2>
            )}
            <div className="tile-grid">
              {products.items.map((product, index) => (
                <ProductTile key={product.id} product={product} eager={index < 2} />
              ))}
            </div>
          </section>
        ) : hasCollections ? null : (
          <div className="empty-state">
            <p className="empty-state-mark" aria-hidden="true">
              ✦
            </p>
            <p>چیزی در این قفسه پیدا نشد.</p>
            {chips.length > 0 ? (
              <Link href="/shop" className="wax-seal">
                پاک کردن پالایش‌ها
              </Link>
            ) : null}
          </div>
        )}

        {products && pageCount > 1 ? (
          <nav className="pager" aria-label="صفحه‌بندی">
            {current > 1 ? (
              <Link
                href={shopHref(pathname, search, { page: String(current - 1) })}
                className="pager-step"
              >
                پیشین
              </Link>
            ) : (
              <span className="pager-step" aria-disabled="true">
                پیشین
              </span>
            )}
            <ul>
              {Array.from({ length: pageCount }, (_, i) => i + 1).map((number) => (
                <li key={number}>
                  <Link
                    href={shopHref(pathname, search, { page: String(number) })}
                    className={`pager-page${number === current ? " is-current" : ""}`}
                    aria-current={number === current ? "page" : undefined}
                  >
                    {formatNumberFa(number)}
                  </Link>
                </li>
              ))}
            </ul>
            {current < pageCount ? (
              <Link
                href={shopHref(pathname, search, { page: String(current + 1) })}
                className="pager-step"
              >
                بعدی
              </Link>
            ) : (
              <span className="pager-step" aria-disabled="true">
                بعدی
              </span>
            )}
          </nav>
        ) : null}
      </div>
    </div>
  );
}
