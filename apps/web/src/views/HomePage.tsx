import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { ShopImage } from "../components/ShopImage";
import { ProductTile } from "../components/ProductTile";
import { CollectionCardLink } from "../components/CollectionCardLink";
import { MediaCarousel } from "../components/MediaGallery";
import { listingMedia } from "../lib/media";
import type { Category, CollectionCard, Paginated, ProductCard } from "../lib/types";

const assurances = [
  { title: "ارسال به سراسر ایران", note: "بسته‌بندی پارچه‌ای و مهر و موم شده" },
  { title: "پرداخت پس از هماهنگی", note: "سفارش ثبت می‌شود، بعد تماس می‌گیریم" },
  { title: "دست‌ساز در کلبه", note: "هر قلم در شمار محدود ساخته می‌شود" },
];

export function HomePage({
  categories,
  collections,
  featured,
  promoText,
}: {
  categories: Category[] | null;
  collections: CollectionCard[] | null;
  featured: Paginated<ProductCard> | null;
  promoText: string;
}) {
  return (
    <>
      <section className="hero">
        <div className="hero-art">
          <ShopImage
            src="/hero-cottage.webp"
            alt="گربهٔ جادوگر پشت پیشخوان کلبه"
            sizes="(min-width: 760px) 1180px, 100vw"
            priority
          />
        </div>
        <div className="hero-copy panel">
          {promoText ? (
            <p className="hero-promo">
              <span className="hero-promo-spark" aria-hidden="true">
                ✦
              </span>
              {promoText}
              <span className="hero-promo-spark" aria-hidden="true">
                ✦
              </span>
            </p>
          ) : null}
          <h1>به کلبه همه‌چی فروشی خوش اومدین</h1>
          <Link href="/shop" className="wax-seal">
            به فروشگاه وارد شوید
          </Link>
        </div>
      </section>

      <ul className="assurances">
        {assurances.map((item) => (
          <li key={item.title}>
            <span className="assurance-mark" aria-hidden="true">
              ✦
            </span>
            <strong>{item.title}</strong>
            <span>{item.note}</span>
          </li>
        ))}
      </ul>

      {collections && collections.length > 0 ? (
        <section aria-labelledby="sets-title">
          <div className="section-head">
            <h2 className="section-title" id="sets-title">
              مجموعه‌ها
            </h2>
          </div>
          <div className="collection-grid">
            {collections.map((collection) => (
              <CollectionCardLink key={collection.id} collection={collection} />
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="shelves-title">
        <div className="section-head">
          <h2 className="section-title" id="shelves-title">
            قفسه‌ها
          </h2>
        </div>
        {categories === null ? (
          <p className="notice">قفسه‌ها باز نشد؛ کمی بعد دوباره تلاش کنید.</p>
        ) : (
          <div className="collection-grid">
            {categories.slice(0, 6).map((category) => {
              const items = listingMedia(category);
              return (
                <div key={category.id} className="collection-card">
                  {items.length ? (
                    <MediaCarousel
                      items={items}
                      alt={category.name}
                      sizes="(min-width: 1024px) 370px, (min-width: 600px) 31vw, 50vw"
                    />
                  ) : (
                    <span className="tile-art-empty" aria-hidden="true">✦</span>
                  )}
                  <Link href={`/shop/${category.slug}`} className="collection-label">
                    <strong>{category.name}</strong>
                    {category._count ? (
                      <small>{formatNumberFa(category._count.products)} قلم</small>
                    ) : null}
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="featured-title">
        <div className="section-head">
          <h2 className="section-title" id="featured-title">
            تازه‌های قفسه
          </h2>
          <Link href="/shop" className="section-link">
            همهٔ قفسه‌ها
          </Link>
        </div>
        {featured === null ? (
          <p className="notice">این قفسه فعلاً در دسترس نیست.</p>
        ) : (
          <div className="tile-grid tile-grid--featured">
            {featured.items.map((product) => (
              <ProductTile key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
