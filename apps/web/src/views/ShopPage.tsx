import Link from "next/link";
import { encodeSitePath, formatNumberFa } from "@magic-cottage/shared";
import { JsonLd } from "../components/JsonLd";
import { ArticleMarkdown } from "../components/ArticleMarkdown";
import { ShopInfiniteGrid } from "../components/ShopInfiniteGrid";
import { shopHref, shopProductQuery, type ShopSearch } from "../lib/shop-query";
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, listingHasFacets } from "../lib/seo";
import type { Category, CollectionCard, FaqItem, Paginated, ProductCard, Tag, ThemeCard } from "../lib/types";

const SORT_LABELS: Record<string, string> = {
  newest: "تازه‌ترین",
  "price-asc": "ارزان‌ترین",
  "price-desc": "گران‌ترین",
  name: "بر اساس نام",
};

function asFaq(value: Category["faq"] | ThemeCard["faq"]): FaqItem[] {
  return Array.isArray(value) ? value.filter((item) => item?.question && item?.answer) : [];
}

export function ShopPage({
  categorySlug,
  subcategorySlug,
  search,
  categories,
  tags,
  products,
  collections,
  category,
  subcategory,
  themes = [],
}: {
  categorySlug?: string;
  subcategorySlug?: string;
  search: ShopSearch;
  categories: Category[];
  tags: Tag[];
  products: Paginated<ProductCard> | null;
  collections: CollectionCard[];
  category?: Category | null;
  subcategory?: Category | null;
  themes?: ThemeCard[];
}) {
  const pathname = subcategorySlug && categorySlug ? `/shop/${categorySlug}/${subcategorySlug}` : categorySlug ? `/shop/${categorySlug}` : "/shop";
  const listing = subcategory ?? category ?? categories.find((item) => item.slug === categorySlug);
  const title = listing?.name ?? "همهٔ قفسه‌ها";
  const total = products?.total ?? 0;
  const current = Number(search.page) || 1;
  const hideSeoCopy = current > 1 || listingHasFacets(search);
  const intro = listing?.intro || listing?.description;
  const faq = asFaq(listing?.faq);
  const children = (category?.children ?? listing?.children ?? []).filter((child) => child.kind !== "LEGACY_THEME");
  const relatedCollections = collections.filter((collection) => {
    if (subcategory) return collection.products?.some((product) => product.subcategory?.slug === subcategory.slug);
    if (category) {
      return (
        collection.shelf?.slug === category.slug ||
        collection.products?.some((product) => product.primaryShelf?.slug === category.slug)
      );
    }
    return true;
  });
  const hideEyebrowSlugs = [categorySlug, subcategorySlug].filter((slug): slug is string => Boolean(slug));
  const productQuery = shopProductQuery({
    ...search,
    categorySlug,
    subcategorySlug,
  }).toString();

  const chips = [
    search.q ? { key: "q", label: `«${search.q}»`, href: shopHref(pathname, search, { q: "", page: "1" }) } : null,
    search.tag
      ? {
          key: "tag",
          label: tags.find((item) => item.slug === search.tag)?.name ?? search.tag,
          href: shopHref(pathname, search, { tag: "", page: "1" }),
        }
      : null,
    search.craft
      ? { key: "craft", label: search.craft === "sculpted" ? "برجسته" : "نقاشی دست", href: shopHref(pathname, search, { craft: "", page: "1" }) }
      : null,
    search.inStock ? { key: "inStock", label: "فقط موجود", href: shopHref(pathname, search, { inStock: "", page: "1" }) } : null,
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
      ? { key: "sort", label: SORT_LABELS[search.sort], href: shopHref(pathname, search, { sort: "newest", page: "1" }) }
      : null,
    search.theme
      ? {
          key: "theme",
          label: themes.find((theme) => theme.slug === search.theme)?.name ?? search.theme,
          href: shopHref(pathname, search, { theme: "", page: "1" }),
        }
      : null,
  ].filter((chip): chip is { key: string; label: string; href: string } => Boolean(chip));

  const crumbs = [
    { name: "خانه", path: "/" },
    { name: "فروشگاه", path: "/shop" },
    ...(category ? [{ name: category.name, path: `/shop/${category.slug}` }] : []),
    ...(subcategory && category ? [{ name: subcategory.name, path: `/shop/${category.slug}/${subcategory.slug}` }] : []),
  ];

  return (
    <div className="shop-results">
      <JsonLd data={breadcrumbJsonLd(crumbs)} />
      {products?.items.length ? (
        <JsonLd
          data={itemListJsonLd({
            name: title,
            path: pathname,
            items: products.items.map((item) => ({ name: item.name, path: `/product/${item.slug}` })),
          })}
        />
      ) : null}
      {!hideSeoCopy && faq.length ? <JsonLd data={faqJsonLd(faq)} /> : null}

      <nav className="breadcrumb" aria-label="مسیر">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">›</span>
        <Link href="/shop">فروشگاه</Link>
        {category ? (
          <>
            <span aria-hidden="true">›</span>
            {subcategory ? <Link href={encodeSitePath(`/shop/${category.slug}`)}>{category.name}</Link> : <span aria-current="page">{category.name}</span>}
          </>
        ) : null}
        {subcategory ? (
          <>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{subcategory.name}</span>
          </>
        ) : null}
      </nav>

      <div className="section-head">
        <h1 className="section-title">
          {title}
          {current > 1 ? ` — صفحه ${formatNumberFa(current)}` : ""}
        </h1>
        {products ? <p className="result-count">{formatNumberFa(total)} قلم</p> : null}
      </div>

      {!hideSeoCopy && intro ? <p className="shop-intro">{intro}</p> : null}

      {children.length > 0 && !subcategory ? (
        <ul className="chip-row shop-subcats">
          {children.map((child) => (
            <li key={child.id}>
              <a href={encodeSitePath(`/shop/${categorySlug}/${child.slug}`)} className="chip chip--link">
                {child.name}
              </a>
            </li>
          ))}
        </ul>
      ) : null}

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

      {products === null ? (
        <p className="notice">قفسه باز نشد؛ کمی بعد دوباره تلاش کنید.</p>
      ) : products.items.length ? (
        <section className="shop-products" aria-labelledby="shop-products-title">
          <h2 className="sr-only" id="shop-products-title">
            کالاها
          </h2>
          <ShopInfiniteGrid
            key={productQuery}
            initial={products}
            query={productQuery}
            hideEyebrowSlugs={hideEyebrowSlugs}
          />
        </section>
      ) : (
        <div className="empty-state">
          <p className="empty-state-mark" aria-hidden="true">
            ✦
          </p>
          <p>چیزی در این قفسه پیدا نشد.</p>
          {chips.length > 0 ? (
            <Link href={categorySlug ? pathname : "/shop"} className="wax-seal">
              پاک کردن پالایش‌ها
            </Link>
          ) : null}
        </div>
      )}

      {relatedCollections.length ? (
        <section className="shop-crosslinks" aria-labelledby="shop-crosslinks-title">
          <h2 className="shop-subhead" id="shop-crosslinks-title">
            مجموعه‌های مرتبط
          </h2>
          <ul className="chip-row">
            {relatedCollections.slice(0, 8).map((collection) => (
              <li key={collection.id}>
                <a href={encodeSitePath(`/collection/${collection.slug}`)} className="chip chip--link">
                  {collection.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!hideSeoCopy && listing?.seoContent ? (
        <section className="shop-guide">
          <h2 className="shop-subhead">راهنمای خرید</h2>
          <ArticleMarkdown markdown={listing.seoContent} media={listing.media ?? []} />
        </section>
      ) : null}

      {!hideSeoCopy && faq.length ? (
        <section className="shop-faq">
          <h2 className="shop-subhead">پرسش‌های پرتکرار</h2>
          {faq.map((item) => (
            <details key={item.question} className="shop-faq-item">
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </section>
      ) : null}
    </div>
  );
}
