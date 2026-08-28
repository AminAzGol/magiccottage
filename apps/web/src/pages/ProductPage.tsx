import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { formatToman } from "@magic-cottage/shared";
import { api } from "../lib/api";
import { ItemCard } from "../components/ItemCard";
import { useCart } from "../lib/cart";
import type { ProductCard } from "../lib/types";

export function ProductPage() {
  const { slug } = useParams();
  const add = useCart((s) => s.add);
  const [qty, setQty] = useState(1);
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

  if (product.isLoading) return <div className="skeleton" style={{ maxWidth: 410 }} />;
  if (!product.data) return <p className="empty">این کارت در کاتالوگ نیست.</p>;

  const item = product.data;
  return (
    <>
      <div className="product-layout">
        <ItemCard product={item} variant="full" showCartButton={false} />
        <aside className="purchase-panel panel">
          <h1>{item.name}</h1>
          <p className="item-price">{formatToman(item.priceToman)}</p>
          <p>{item.stock > 0 ? `موجود: ${item.stock} عدد` : "ناموجود"}</p>
          <div className="qty-row">
            <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))}>
              −
            </button>
            <strong>{qty}</strong>
            <button type="button" onClick={() => setQty((n) => n + 1)}>
              +
            </button>
          </div>
          <button
            type="button"
            className="wax-seal"
            disabled={item.stock < 1}
            onClick={() => add(item.id, qty)}
          >
            افزودن به سبد
          </button>
          <p style={{ marginTop: 22 }}>{item.description}</p>
        </aside>
      </div>
      {(related.data ?? []).length > 0 ? (
        <>
          <h2 className="section-title">از همین قفسه</h2>
          <div className="card-grid">
            {related.data!.map((rel) => (
              <ItemCard key={rel.id} product={rel} />
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
