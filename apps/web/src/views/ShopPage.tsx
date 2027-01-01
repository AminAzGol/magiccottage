import Link from "next/link";
import { encodeSitePath, formatNumberFa } from "@magic-cottage/shared";
import { JsonLd } from "../components/JsonLd";
import { ArticleMarkdown } from "../components/ArticleMarkdown";
import { ShopChipRails } from "../components/ShopChipRails";
import { ShopFilterSlot } from "../components/ShopFilterSlot";
import { ShopInfiniteGrid } from "../components/ShopInfiniteGrid";
import { shopProductQuery, type ShopSearch } from "../lib/shop-query";
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, listingHasFacets, listingHeading } from "../lib/seo";
import type { Category, CollectionCard, FaqItem, Paginated, ProductCard, Tag, ThemeCard } from "../lib/types";

function asFaq(value: Category["faq"] | ThemeCard["faq"]): FaqItem[] {
  return Array.isArray(value) ? value.filter((item) => item?.question && item?.answer) : [];
}

export function ShopPage({
  categorySlug,
  subcategorySlug,
  search,
  categories,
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
  tags?: Tag[];
  products: Paginated<ProductCard> | null;
  collections: CollectionCard[];
  category?: Category | null;
  subcategory?: Category | null;
  themes?: ThemeCard[];
}) {
  const pathname = subcategorySlug && categorySlug ? `/shop/${categorySlug}/${subcategorySlug}` : categorySlug ? `/shop/${categorySlug}` : "/shop";
  const listing = subcategory ?? category ?? categories.find((item) => item.slug === categorySlug);
  const title = listingHeading(listing, "همهٔ قفسه‌ها");
  const categoryHeading = listingHeading(category);
  const subcategoryHeading = listingHeading(subcategory);
  const total = products?.total ?? 0;
  const current = Number(search.page) || 1;
  const hideSeoCopy = current > 1 || listingHasFacets(search);
  const intro = listing?.intro || listing?.description;
  const faq = asFaq(listing?.faq);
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

  const crumbs = [
    { name: "خانه", path: "/" },
    { name: "فروشگاه", path: "/shop" },
    ...(category ? [{ name: categoryHeading, path: `/shop/${category.slug}` }] : []),
    ...(subcategory && category ? [{ name: subcategoryHeading, path: `/shop/${category.slug}/${subcategory.slug}` }] : []),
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
            {subcategory ? <Link href={encodeSitePath(`/shop/${category.slug}`)}>{categoryHeading}</Link> : <span aria-current="page">{categoryHeading}</span>}
          </>
        ) : null}
        {subcategory ? (
          <>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{subcategoryHeading}</span>
          </>
        ) : null}
      </nav>

      <div className="shop-body">
        <aside className="shop-side">
          <ShopFilterSlot />
          <ShopChipRails types={categories} themes={themes} />
        </aside>
        <div className="shop-main">
      <div className="section-head">
        <h1 className="section-title">
          {title}
          {current > 1 ? ` — صفحه ${formatNumberFa(current)}` : ""}
        </h1>
        {products ? <p className="result-count">{formatNumberFa(total)} قلم</p> : null}
      </div>

      {!hideSeoCopy && intro ? <p className="shop-intro">{intro}</p> : null}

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
          {listingHasFacets(search) ? (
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
      </div>
    </div>
  );
}
