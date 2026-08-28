import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { formatToman } from "@magic-cottage/shared";
import { api } from "../lib/api";
import { useCart } from "../lib/cart";
import type { Paginated, ProductCard } from "../lib/types";

export function CartPage() {
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const products = useQuery({
    queryKey: ["products", "cart", items.map((i) => i.productId).join(",")],
    queryFn: () => {
      const ids = items.map((i) => i.productId).join(",");
      return api<Paginated<ProductCard>>(`/products?ids=${encodeURIComponent(ids)}&pageSize=48`);
    },
    enabled: items.length > 0,
  });
  const byId = new Map((products.data?.items ?? []).map((p) => [p.id, p]));
  const lines = items
    .map((line) => {
      const product = byId.get(line.productId);
      return product ? { ...line, product } : null;
    })
    .filter((row): row is { productId: string; quantity: number; product: ProductCard } => Boolean(row));
  const subtotal = lines.reduce((sum, line) => sum + line.product.priceToman * line.quantity, 0);

  return (
    <section className="ledger panel">
      <h1>طومار سبد</h1>
      {items.length === 0 ? (
        <p>سبد حصیری خالی است.</p>
      ) : (
        <>
          {lines.map((line) => (
            <div className="ledger-row" key={line.productId}>
              <Link to={`/product/${line.product.slug}`}>{line.product.name}</Link>
              <span>{formatToman(line.product.priceToman)}</span>
              <div className="qty-row" style={{ margin: 0 }}>
                <button type="button" onClick={() => setQty(line.productId, line.quantity - 1)}>
                  −
                </button>
                <strong>{line.quantity}</strong>
                <button type="button" onClick={() => setQty(line.productId, line.quantity + 1)}>
                  +
                </button>
              </div>
              <button type="button" onClick={() => remove(line.productId)}>
                حذف
              </button>
            </div>
          ))}
          <p className="ledger-total">جمع: {formatToman(subtotal)}</p>
          <Link to="/checkout" className="wax-seal">
            ادامه به ثبت سفارش
          </Link>
        </>
      )}
    </section>
  );
}
