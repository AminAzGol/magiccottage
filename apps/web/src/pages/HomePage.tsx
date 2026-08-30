import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { formatNumberFa } from "@magic-cottage/shared";
import { api } from "../lib/api";
import { ProductTile, TileSkeleton } from "../components/ProductTile";
import type { Category, Paginated, ProductCard } from "../lib/types";

const collectionArt: Record<string, string> = {
  tea: "/uploads/moon-library.jpg",
  cocoa: "/uploads/midnight-cocoa.jpg",
  vessels: "/uploads/rabbit-mug.png",
  candles: "/uploads/tavern-hearth.jpg",
  preserves: "/uploads/potion-sheet.jpg",
  herbs: "/uploads/herb-kitchen.jpg",
};

const assurances = [
  { title: "ارسال به سراسر ایران", note: "بسته‌بندی پارچه‌ای و مهر و موم شده" },
  { title: "پرداخت پس از هماهنگی", note: "سفارش ثبت می‌شود، بعد تماس می‌گیریم" },
  { title: "دست‌ساز در کلبه", note: "هر قلم در شمار محدود ساخته می‌شود" },
];

export function HomePage() {
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => api<Category[]>("/categories"),
  });
  const featured = useQuery({
    queryKey: ["products", "featured"],
    queryFn: () => api<Paginated<ProductCard>>("/products?featured=true&pageSize=4"),
  });

  return (
    <>
      <section className="hero">
        <div className="hero-art">
          <img
            src="/kitty-hobbit-store-2.png"
            alt="گربهٔ جادوگر پشت پیشخوان کلبه"
            fetchPriority="high"
            decoding="async"
          />
        </div>
        <div className="hero-copy panel">
          <p className="hero-promo">
            <span className="hero-promo-spark" aria-hidden="true">
              ✦
            </span>
            ۲۰ درصد تخفیف پیشواز پاییز
            <span className="hero-promo-spark" aria-hidden="true">
              ✦
            </span>
          </p>
          <h1>به کلبه همه‌چی فروشی خوش اومدین</h1>
          <Link to="/shop" className="wax-seal">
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

      <section aria-labelledby="collections-title">
        <div className="section-head">
          <h2 className="section-title" id="collections-title">
            مجموعه‌ها
          </h2>
        </div>
        {categories.isError ? (
          <p className="notice">قفسه‌ها باز نشد؛ کمی بعد دوباره تلاش کنید.</p>
        ) : (
          <div className="collection-grid">
            {categories.isLoading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="collection-card collection-card--skeleton" aria-hidden="true" />
                ))
              : categories.data?.slice(0, 6).map((category) => (
                  <Link key={category.id} to={`/shop/${category.slug}`} className="collection-card">
                    <img
                      src={collectionArt[category.slug] ?? "/hero-kitchen.jpg"}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                    <span className="collection-label">
                      <strong>{category.name}</strong>
                      {category._count ? (
                        <small>{formatNumberFa(category._count.products)} قلم</small>
                      ) : null}
                    </span>
                  </Link>
                ))}
          </div>
        )}
      </section>

      <section aria-labelledby="featured-title">
        <div className="section-head">
          <h2 className="section-title" id="featured-title">
            تازه‌های قفسه
          </h2>
          <Link to="/shop" className="section-link">
            همهٔ قفسه‌ها
          </Link>
        </div>
        {featured.isError ? (
          <p className="notice">این قفسه فعلاً در دسترس نیست.</p>
        ) : (
          <div className="tile-grid tile-grid--featured">
            {featured.isLoading
              ? Array.from({ length: 4 }).map((_, i) => <TileSkeleton key={i} />)
              : featured.data?.items.map((product, index) => (
                  <ProductTile key={product.id} product={product} eager={index < 2} />
                ))}
          </div>
        )}
      </section>
    </>
  );
}
