"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { formatJalali, formatToman, ORDER_STATUS_LABELS, type OrderStatus } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import type { Order } from "../../lib/types";

type ProductStats = { total: number; active: number; lowStock: number; outOfStock: number };
type ProductOption = { id: string; name: string };

export function AdminDashboardPage() {
  const stats = useQuery({
    queryKey: ["admin", "products", "stats"],
    queryFn: () => api<ProductStats>("/admin/products/stats"),
  });
  const soldOut = useQuery({
    queryKey: ["admin", "products", "sold-out"],
    queryFn: () => api<{ items: ProductOption[] }>("/admin/products?stock=out&pageSize=10"),
  });
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: () => api<Order[]>("/admin/orders") });

  const ledger = orders.data ?? [];
  const active = stats.data?.active ?? 0;
  const inactive = (stats.data?.total ?? 0) - active;
  const soldOutItems = soldOut.data?.items ?? [];
  const pending = ledger.filter(
    (order) => order.status === "PENDING_REVIEW" || order.status === "AWAITING_PAYMENT",
  ).length;
  const packing = ledger.filter((order) => order.status === "PACKING" || order.status === "CONFIRMED").length;
  const recent = ledger.slice(0, 6);

  return (
    <section className="admin-page">
      <h1>آمار کلبه</h1>
      <div className="admin-stats">
        <Link href="/admin/products" className="admin-stat panel">
          <strong>{active}</strong>
          <span>کالای فعال</span>
        </Link>
        <Link href="/admin/products" className="admin-stat panel">
          <strong>{inactive}</strong>
          <span>کالای غیرفعال</span>
        </Link>
        <Link href="/admin/orders" className="admin-stat panel">
          <strong>{pending}</strong>
          <span>سفارش در انتظار</span>
        </Link>
        <Link href="/admin/orders" className="admin-stat panel">
          <strong>{ledger.length}</strong>
          <span>همه سفارش‌ها</span>
        </Link>
      </div>
      <p className="admin-section-title">در جریان بسته‌بندی: {packing}</p>
      <h2 className="admin-section-title">سفارش‌های تازه</h2>
      <div className="admin-cards admin-cards--rows">
        {recent.length === 0 ? <p className="admin-empty panel">سفارشی نیست.</p> : null}
        {recent.map((order) => (
          <article key={order.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h3 className="admin-card-title">{order.code}</h3>
                <span className="admin-badge">{ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}</span>
              </div>
              <p className="admin-card-row">
                <span>{order.fullName}</span>
                <span>{formatToman(order.totalToman)}</span>
              </p>
              <p className="admin-card-row">
                <span>{order.phone}</span>
                <span>{formatJalali(order.createdAt)}</span>
              </p>
            </div>
          </article>
        ))}
      </div>
      <h2 className="admin-section-title">بدون موجودی</h2>
      <div className="admin-cards admin-cards--rows">
        {soldOutItems.length === 0 ? <p className="admin-empty panel">همه کالاها موجودند.</p> : null}
        {soldOutItems.map((product) => (
          <article key={product.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-row">
              <strong>{product.name}</strong>
              <span className="admin-badge is-off">ناموجود</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
