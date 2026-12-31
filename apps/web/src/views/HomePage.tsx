import Link from "next/link";
import { THEME_KIND_LABELS } from "@magic-cottage/shared";
import { ShopImage } from "../components/ShopImage";
import { ProductTile } from "../components/ProductTile";
import { CollectionCardLink } from "../components/CollectionCardLink";
import { homepageShelfThemes } from "../lib/home-shelves";
import type { CollectionCard, Paginated, ProductCard, ThemeCard } from "../lib/types";

const assurances = [
  { title: "ارسال به سراسر ایران", note: "بسته‌بندی کارتونی مقاوم و مهر و موم شده" },
  { title: "ضمانت سالم رسیدن", note: "آسیب‌دیده؟ ← عکس بفرست ← تعویض رایگان" },
  { title: "دست‌ساز در کلبه", note: "هر قلم در شمار محدود ساخته می‌شود" },
];

export function HomePage({
  themes,
  collections,
  featured,
  promoText,
}: {
  themes: ThemeCard[] | null;
  collections: CollectionCard[] | null;
  featured: Paginated<ProductCard> | null;
  promoText: string;
}) {
  const shelves = homepageShelfThemes(themes);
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
          <p className="hero-lede">
            اکسوری و سرامیک؛ هری‌ پاتر، هالویین و کریسمس
          </p>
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

      <section aria-labelledby="shelves-title">
        <div className="section-head">
          <h2 className="section-title" id="shelves-title">
            قفسه‌ها
          </h2>
        </div>
        {themes === null ? (
          <p className="notice">قفسه‌ها باز نشد؛ کمی بعد دوباره تلاش کنید.</p>
        ) : (
          <div className="collection-grid">
            {shelves.map((theme) => (
              <CollectionCardLink
                key={theme.id}
                collection={theme}
                href={`/theme/${theme.slug}`}
                kicker={THEME_KIND_LABELS[theme.kind]}
              />
            ))}
          </div>
        )}
      </section>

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
