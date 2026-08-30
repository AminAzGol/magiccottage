import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { formatNumberFa } from "@magic-cottage/shared";
import { api } from "../lib/api";
import { ProductPoster } from "../components/ProductPoster";
import { ProductTile, TileSkeleton } from "../components/ProductTile";
import { QtyStepper } from "../components/QtyStepper";
import { Price, discountPercent } from "../components/Price";
import { CheckIcon } from "../components/Icons";
import { useCart } from "../lib/cart";
import type { ProductCard } from "../lib/types";

export function ProductPage() {
  const { slug } = useParams();
  const add = useCart((s) => s.add);
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const product = useQuery({
    queryKey: ["product", slug],
    queryFn: () => api<ProductCard>(`/products/${slug}`),
    enabled: Boolean(slug),
  });
  const related = useQuery({
    queryKey: ["related", slug],
    queryFn: () => api<ProductCard[]>(`/products/${slug}/related`),
    enabled: Boolean(slug),
  });

  useEffect(() => {
    setQty(1);
    setActiveImage(0);
  }, [slug]);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (product.isLoading) {
    return (
      <div className="product-layout" aria-busy="true">
        <div className="poster poster--skeleton" />
        <div className="purchase-panel panel">
          <span className="skeleton-line" style={{ width: "40%", height: 26 }} />
          <span className="skeleton-line" style={{ width: "60%" }} />
          <span className="skeleton-line" style={{ width: "100%", height: 48, marginTop: 20 }} />
          <span className="skeleton-line" style={{ width: "90%", marginTop: 24 }} />
          <span className="skeleton-line" style={{ width: "75%" }} />
        </div>
      </div>
    );
  }

  if (product.isError || !product.data) {
    return (
      <div className="empty-state">
        <p className="empty-state-mark" aria-hidden="true">
          ✦
        </p>
        <p>این کارت در کاتالوگ کلبه نیست.</p>
        <Link to="/shop" className="wax-seal">
          بازگشت به فروشگاه
        </Link>
      </div>
    );
  }

  const item = product.data;
  const soldOut = item.stock < 1;
  const off = discountPercent(item.priceToman, item.compareAtToman);

  function handleAdd() {
    add(item.id, qty);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  }

  const addLabel = soldOut ? (
    "ناموجود"
  ) : added ? (
    <>
      <CheckIcon />
      افزوده شد
    </>
  ) : (
    "افزودن به سبد"
  );

  return (
    <>
      <nav className="breadcrumb" aria-label="مسیر">
        <Link to="/">خانه</Link>
        <span aria-hidden="true">›</span>
        <Link to={`/shop/${item.category.slug}`}>{item.category.name}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">{item.name}</span>
      </nav>

      <div className="product-layout">
        <div className="product-art">
          <ProductPoster product={item} imageIndex={activeImage} />
          {item.images.length > 1 ? (
            <div className="thumb-strip" role="group" aria-label="تصاویر کالا">
              {item.images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  className={`thumb-button${index === activeImage ? " is-active" : ""}`}
                  aria-pressed={index === activeImage}
                  onClick={() => setActiveImage(index)}
                >
                  <img src={image.url} alt={image.alt || `${item.name} — تصویر ${index + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <aside className="purchase-panel panel" aria-label="خرید کالا">
          <div className="purchase-price">
            <Price toman={item.priceToman} compareAt={item.compareAtToman} size="lg" />
            {off > 0 ? <span className="save-badge">{formatNumberFa(off)}٪ تخفیف</span> : null}
          </div>

          <p className={`stock-line${soldOut ? " is-out" : ""}`}>
            {soldOut
              ? "این قلم فعلاً در قفسه نیست"
              : item.stock <= 3
                ? `تنها ${formatNumberFa(item.stock)} عدد در قفسه مانده`
                : `${formatNumberFa(item.stock)} عدد در قفسه موجود است`}
          </p>

          <div className="buy-row">
            <QtyStepper value={qty} onChange={setQty} max={Math.max(1, item.stock)} />
            <button
              type="button"
              className={`wax-seal${added ? " is-added" : ""}`}
              disabled={soldOut}
              onClick={handleAdd}
            >
              {addLabel}
            </button>
          </div>

          <p className="pay-note">
            پرداخت آنلاین نداریم؛ سفارش ثبت می‌شود و برای هماهنگی پرداخت با شما تماس می‌گیریم.
          </p>

          <section className="lore">
            <h2>روایت این قلم</h2>
            <p>{item.description}</p>
          </section>

          {item.tags.length > 0 ? (
            <ul className="tag-row">
              {item.tags.map((label) => (
                <li key={label.id}>
                  <Link to={`/shop?tag=${label.slug}`} className="chip chip--link">
                    {label.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </aside>
      </div>

      {related.isLoading || (related.data ?? []).length > 0 ? (
        <section aria-labelledby="related-title">
          <div className="section-head">
            <h2 className="section-title" id="related-title">
              از همین قفسه
            </h2>
            <Link to={`/shop/${item.category.slug}`} className="section-link">
              همهٔ {item.category.name}
            </Link>
          </div>
          <div className="tile-grid">
            {related.isLoading
              ? Array.from({ length: 3 }).map((_, i) => <TileSkeleton key={i} />)
              : related.data!.map((rel) => <ProductTile key={rel.id} product={rel} />)}
          </div>
        </section>
      ) : null}

      <div className="buy-bar">
        <Price toman={item.priceToman} size="sm" />
        <QtyStepper value={qty} onChange={setQty} max={Math.max(1, item.stock)} size="sm" />
        <button
          type="button"
          className={`wax-seal${added ? " is-added" : ""}`}
          disabled={soldOut}
          onClick={handleAdd}
        >
          {addLabel}
        </button>
      </div>
    </>
  );
}
