import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "../lib/api";
import { ItemCard } from "../components/ItemCard";
import type { Category, Paginated, ProductCard } from "../lib/types";

const doorImages: Record<string, string> = {
  tea: "/hero-kitchen.jpg",
  cocoa: "/hero-library.jpg",
  vessels: "/hero-burrow.jpg",
  candles: "/hero-library.jpg",
  preserves: "/hero-kitchen.jpg",
  herbs: "/hero-burrow.jpg",
};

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
        <img src="/hero-library.jpg" alt="کتابخانه گرم کلبه در نور ماه" />
        <div className="hero-scroll panel">
          <h1>به کلبه جادویی خوش آمدید</h1>
          <p>چای، شمع، ماگ و مرباهایی که از قفسه‌های یک کلبهٔ جنگلی آمده‌اند.</p>
          <Link to="/shop" className="wax-seal">
            به فروشگاه وارد شوید
          </Link>
        </div>
      </section>
      <h2 className="section-title">مجموعه‌ها</h2>
      <div className="doorway-grid">
        {(categories.data ?? []).slice(0, 6).map((category) => (
          <Link
            key={category.id}
            to={`/shop/${category.slug}`}
            className="doorway"
            style={{ backgroundImage: `url(${doorImages[category.slug] ?? "/hero-kitchen.jpg"})` }}
          >
            <span>{category.name}</span>
          </Link>
        ))}
      </div>
      <h2 className="section-title">تازه‌های قفسه</h2>
      <div className="card-grid">
        {(featured.data?.items ?? []).map((product) => (
          <ItemCard key={product.id} product={product} />
        ))}
      </div>
    </>
  );
}
