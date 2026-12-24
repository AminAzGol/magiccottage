import Link from "next/link";
import { encodeSitePath, formatNumberFa } from "@magic-cottage/shared";
import { ProductTile } from "../components/ProductTile";
import { JsonLd } from "../components/JsonLd";
import { ArticleMarkdown } from "../components/ArticleMarkdown";
import { shopHref, type ShopSearch } from "../lib/shop-query";
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, listingHasFacets } from "../lib/seo";
import type { Category, CollectionCard, FaqItem, Paginated, ProductCard, ThemeCard } from "../lib/types";

function asFaq(value: ThemeCard["faq"]): FaqItem[] {
  return Array.isArray(value) ? value.filter((item) => item?.question && item?.answer) : [];
}

export function ThemePage({
  theme,
  search,
  products,
  types,
  collections,
  relatedThemes,
}: {
  theme: ThemeCard;
  search: ShopSearch;
  products: Paginated<ProductCard> | null;
  types: Category[];
  collections: CollectionCard[];
  relatedThemes: ThemeCard[];
}) {
  const pathname = `/theme/${theme.slug}`;
  const current = Number(search.page) || 1;
  const hideSeoCopy = current > 1 || listingHasFacets(search);
  const faq = asFaq(theme.faq);
  const intro = theme.intro;
  const pageCount = products?.pageCount ?? 0;
  const typeChips = (theme.shelves?.length ? theme.shelves : types).filter((item) => item.kind !== "LEGACY_THEME");

  return (
    <div className="shop-results">
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "خانه", path: "/" },
          { name: "فروشگاه", path: "/shop" },
          { name: theme.name, path: pathname },
        ])}
      />
      {products?.items.length ? (
        <JsonLd
          data={itemListJsonLd({
            name: theme.name,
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
        <span aria-hidden="true">›</span>
        <span aria-current="page">{theme.name}</span>
      </nav>

      <div className="section-head">
        <h1 className="section-title">
          {theme.name}
          {current > 1 ? ` — صفحه ${formatNumberFa(current)}` : ""}
        </h1>
        {products ? <p className="result-count">{formatNumberFa(products.total)} قلم</p> : null}
      </div>

      {!hideSeoCopy && intro ? <p className="shop-intro">{intro}</p> : null}

      {typeChips.length ? (
        <ul className="chip-row shop-subcats">
          {typeChips.map((item) => {
            const href =
              item.kind === "SUBCATEGORY" && item.parent?.slug
                ? `/shop/${item.parent.slug}/${item.slug}`
                : `/shop/${item.slug}`;
            return (
              <li key={item.id}>
                <a href={encodeSitePath(href)} className="chip chip--link">
                  {item.name}
                </a>
              </li>
            );
          })}
        </ul>
      ) : null}

      {products === null ? (
        <p className="notice">قفسه باز نشد؛ کمی بعد دوباره تلاش کنید.</p>
      ) : products.items.length ? (
        <div className="tile-grid">
          {products.items.map((product, index) => (
            <ProductTile key={product.id} product={product} eager={index < 2} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <p>چیزی در این تم پیدا نشد.</p>
        </div>
      )}

      {products && pageCount > 1 ? (
        <nav className="pager" aria-label="صفحه‌بندی">
          {current > 1 ? (
            <Link href={shopHref(pathname, search, { page: String(current - 1) })} className="pager-step">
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
        </nav>
      ) : null}

      <section className="shop-crosslinks">
        <h2 className="shop-subhead">مجموعه‌ها و تم‌های مرتبط</h2>
        <ul className="chip-row">
          {collections.slice(0, 8).map((collection) => (
            <li key={collection.id}>
              <a href={encodeSitePath(`/collection/${collection.slug}`)} className="chip chip--link">
                {collection.name}
              </a>
            </li>
          ))}
          {relatedThemes
            .filter((item) => item.slug !== theme.slug)
            .slice(0, 8)
            .map((item) => (
              <li key={item.id}>
                <a href={encodeSitePath(`/theme/${item.slug}`)} className="chip chip--link">
                  {item.name}
                </a>
              </li>
            ))}
        </ul>
      </section>

      {!hideSeoCopy && theme.seoContent ? (
        <section className="shop-guide">
          <h2 className="shop-subhead">راهنمای خرید</h2>
          <ArticleMarkdown markdown={theme.seoContent} media={theme.media ?? []} />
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
