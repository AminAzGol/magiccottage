"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { formatJalali, formatToman, ORDER_STATUS_LABELS, type OrderStatus } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import type { Order } from "../../lib/types";

type AdminProduct = {
  id: string;
  name: string;
  kind: "UNIQUE" | "STANDARD" | "VARIANT";
  uniqueAvailable: boolean;
  isActive: boolean;
  skus: { stock: number }[];
  pieces: { isAvailable: boolean }[];
};

function isSoldOut(product: AdminProduct) {
  if (product.kind === "UNIQUE") return !product.uniqueAvailable;
  if (product.kind === "VARIANT") return product.pieces.every((piece) => !piece.isAvailable);
  return product.skus.length === 0 || product.skus.every((sku) => sku.stock <= 0);
}

export function AdminDashboardPage() {
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: () => api<AdminProduct[]>("/admin/products") });
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: () => api<Order[]>("/admin/orders") });

  const catalog = products.data ?? [];
  const ledger = orders.data ?? [];
  const active = catalog.filter((item) => item.isActive).length;
  const inactive = catalog.length - active;
  const soldOut = catalog.filter(isSoldOut);
  const pending = ledger.filter(
    (order) => order.status === "PENDING_REVIEW" || order.status === "AWAITING_PAYMENT",
  ).length;
  const packing = ledger.filter((order) => order.status === "PACKING" || order.status === "CONFIRMED").length;
  const crafting = ledger.filter((order) => order.status === "CRAFTING").length;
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
      <p className="admin-section-title">در حال ساخت: {crafting}</p>
      <h2 className="admin-section-title">سفارش‌های تازه</h2>
      <div className="admin-cards admin-cards--rows">
        {recent.length === 0 ? <p className="admin-empty panel">سفارشی نیست.</p> : null}
        {recent.map((order) => (
          <article key={order.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h3 className="admin-card-title">{order.code}</h3>
                <span className="admin-badge">{ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}</span>
                {order.isCrafting ? <span className="admin-badge admin-badge--crafting">سفارش ساخت</span> : null}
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
        {soldOut.length === 0 ? <p className="admin-empty panel">همه کالاها موجودند.</p> : null}
        {soldOut.map((product) => (
          <article key={product.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-row">
              <strong>{product.name}</strong>
              <span className="admin-badge is-off">{product.isActive ? "ناموجود" : "غیرفعال"}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
