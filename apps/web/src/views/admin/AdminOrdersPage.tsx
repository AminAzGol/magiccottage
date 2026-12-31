"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_PROVIDER_LABELS,
  formatJalali,
  formatNumberFa,
  formatToman,
  type OrderStatus,
} from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminOrderDialog, type OrderPanel } from "../../components/admin/AdminOrderDialog";
import { paymentMethodLabel } from "../../lib/payment-method-label";
import type { Order } from "../../lib/types";

export function AdminOrdersPage() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [panel, setPanel] = useState<OrderPanel>("view");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: () => api<Order[]>("/admin/orders") });

  const filtered = (orders.data ?? []).filter((order) => {
    if (statusFilter !== "all" && order.status !== statusFilter) return false;
    if (typeFilter !== "all" && Boolean(order.isCrafting) !== (typeFilter === "crafting")) return false;
    return matchesQuery(
      query,
      order.code,
      order.fullName,
      order.phone,
      order.city,
      order.province,
      order.addressLine,
      order.paymentProvider,
      order.paymentProvider ? (PAYMENT_PROVIDER_LABELS[order.paymentProvider] ?? order.paymentProvider) : "پرداخت نشده",
      ...order.items.map((item) => item.productName),
    );
  });
  const openOrder = (orders.data ?? []).find((order) => order.id === openId) ?? null;

  function open(id: string, next: OrderPanel) {
    setOpenId(id);
    setPanel(next);
  }

  return (
    <section className="admin-page">
      <AdminListBar title="سفارش‌ها" query={query} onQuery={setQuery} searchPlaceholder="کد، نام، تلفن یا کالا">
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">همه وضعیت‌ها</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>{ORDER_STATUS_LABELS[status]}</option>
          ))}
        </select>
        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
          <option value="all">همه سفارش‌ها</option>
          <option value="regular">سفارش عادی</option>
          <option value="crafting">سفارش ساخت</option>
        </select>
      </AdminListBar>
      {filtered.length === 0 ? <p className="admin-empty panel">سفارشی پیدا نشد.</p> : null}
      <div className="admin-cards admin-cards--rows admin-cards--orders">
        {filtered.map((order) => {
          const status = order.status as OrderStatus;
          const pieceCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
          const collectionCount = new Set(
            order.items.flatMap((item) => (item.collectionId ? [item.collectionId] : [])),
          ).size;
          return (
            <article key={order.id} className="admin-order panel" data-status={order.status}>
              <button type="button" className="admin-order-summary" onClick={() => open(order.id, "view")}>
                <div className="admin-order-head">
                  <h2 className="admin-order-code">{order.code}</h2>
                  <span className="admin-badge admin-badge--status">
                    {ORDER_STATUS_LABELS[status] ?? order.status}
                  </span>
                  {order.isCrafting ? <span className="admin-badge admin-badge--crafting">سفارش ساخت</span> : null}
                  <span className={`admin-badge${order.paidAt && order.paymentProvider ? " is-on" : " is-off"}`}>
                    {paymentMethodLabel(order)}
                  </span>
                </div>
                <p className="admin-order-meta">
                  <span>{order.fullName}</span>
                  <span dir="ltr">{order.phone}</span>
                  <span>{order.city}</span>
                </p>
                <p className="admin-order-meta">
                  <span>{formatNumberFa(pieceCount)} قلم</span>
                  {collectionCount > 0 ? <span>{formatNumberFa(collectionCount)} مجموعه</span> : null}
                  <strong>{formatToman(order.totalToman)}</strong>
                  <span>{formatJalali(order.createdAt)}</span>
                </p>
              </button>
              <div className="admin-order-actions admin-card-actions">
                <button type="button" onClick={() => open(order.id, "edit")}>ویرایش سفارش</button>
                <button type="button" onClick={() => open(order.id, "status")}>تغییر وضعیت</button>
              </div>
            </article>
          );
        })}
      </div>
      <AdminOrderDialog
        order={openOrder}
        panel={panel}
        onPanel={setPanel}
        onClose={() => {
          setOpenId(null);
          setPanel("view");
        }}
      />
    </section>
  );
}
