"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, formatJalali, formatToman, type CreateOrderItemInput, type OrderStatus } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import type { Order } from "../../lib/types";

type AdminProduct = {
  id: string;
  name: string;
  kind: "UNIQUE" | "STANDARD" | "VARIANT";
  skus: { id: string; stock: number; optionValues: { label: string }[] }[];
  pieces: { id: string; name: string; isAvailable: boolean }[];
};

function storedToInput(item: Order["items"][number]): CreateOrderItemInput | null {
  if (item.pieceId && item.productId) return { kind: "VARIANT", productId: item.productId, pieceId: item.pieceId };
  if (item.skuId && item.productId) {
    return { kind: "STANDARD", productId: item.productId, skuId: item.skuId, quantity: item.quantity };
  }
  if (item.productId) return { kind: "UNIQUE", productId: item.productId };
  return null;
}

export function AdminOrdersPage() {
  const client = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const orders = useQuery({ queryKey: ["admin", "orders"], queryFn: () => api<Order[]>("/admin/orders") });
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: () => api<AdminProduct[]>("/admin/products") });
  const [addProductId, setAddProductId] = useState("");
  const [addSkuId, setAddSkuId] = useState("");
  const [addPieceId, setAddPieceId] = useState("");

  const selected = (products.data ?? []).find((product) => product.id === addProductId);
  const filtered = (orders.data ?? []).filter((order) => {
    if (statusFilter !== "all" && order.status !== statusFilter) return false;
    return matchesQuery(query, order.code, order.fullName, order.phone, order.city, order.province);
  });

  async function saveItems(order: Order, items: CreateOrderItemInput[]) {
    await api(`/admin/orders/${order.id}/items`, {
      method: "PATCH",
      body: JSON.stringify({ items }),
    });
    client.invalidateQueries({ queryKey: ["admin", "orders"] });
  }

  return (
    <section className="admin-page">
      <AdminListBar title="سفارش‌ها" query={query} onQuery={setQuery} searchPlaceholder="کد، نام یا تلفن">
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">همه وضعیت‌ها</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>{ORDER_STATUS_LABELS[status]}</option>
          ))}
        </select>
      </AdminListBar>
      {filtered.length === 0 ? <p className="admin-empty panel">سفارشی پیدا نشد.</p> : null}
      <div className="admin-cards admin-cards--rows">
        {filtered.map((order) => (
          <article key={order.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h2 className="admin-card-title">{order.code}</h2>
                <span className="admin-badge">{ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}</span>
              </div>
              <p className="admin-card-row">
                <span>{order.fullName}</span>
                <strong>{formatToman(order.totalToman)}</strong>
              </p>
              <p className="admin-card-row">
                <span>{order.phone}</span>
                <span>{formatJalali(order.createdAt)}</span>
              </p>
              <p className="admin-card-row">{order.province}، {order.city}</p>
              <label className="admin-field">
                وضعیت
                <select
                  className="admin-status"
                  value={order.status}
                  onChange={(e) =>
                    api(`/admin/orders/${order.id}/status`, {
                      method: "PATCH",
                      body: JSON.stringify({ status: e.target.value }),
                    }).then(() => client.invalidateQueries({ queryKey: ["admin", "orders"] }))
                  }
                >
                  {ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {ORDER_STATUS_LABELS[status as OrderStatus]}
                    </option>
                  ))}
                </select>
              </label>
              <div className="admin-card-actions">
                <button type="button" onClick={() => setOpenId(openId === order.id ? null : order.id)}>
                  {openId === order.id ? "بستن اقلام" : "اقلام سفارش"}
                </button>
              </div>
              {openId === order.id ? (
                <>
                  <ul className="admin-order-items">
                    {order.items.map((item) => (
                      <li key={item.id}>
                        <span>
                          {item.productName}
                          {item.pieceName || item.skuLabel ? ` — ${item.pieceName || item.skuLabel}` : ""}
                          {" × "}
                          {item.quantity}
                        </span>
                        {order.status !== "CANCELLED" ? (
                          <button
                            type="button"
                            className="is-danger"
                            onClick={() => {
                              const next = order.items
                                .filter((row) => row.id !== item.id)
                                .map(storedToInput)
                                .filter((row): row is CreateOrderItemInput => Boolean(row));
                              saveItems(order, next);
                            }}
                          >
                            حذف
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                  {order.status !== "CANCELLED" ? (
                    <div className="admin-form">
                      <label className="form-row form-row--wide">
                        افزودن کالا
                        <select value={addProductId} onChange={(e) => { setAddProductId(e.target.value); setAddSkuId(""); setAddPieceId(""); }}>
                          <option value="">انتخاب کالا</option>
                          {(products.data ?? []).map((product) => (
                            <option key={product.id} value={product.id}>{product.name}</option>
                          ))}
                        </select>
                      </label>
                      {selected?.kind === "STANDARD" ? (
                        <label className="form-row form-row--wide">
                          ترکیب
                          <select value={addSkuId} onChange={(e) => setAddSkuId(e.target.value)}>
                            <option value="">SKU</option>
                            {selected.skus.map((sku) => (
                              <option key={sku.id} value={sku.id}>
                                {sku.optionValues.map((value) => value.label).join(" / ") || "پیش‌فرض"} ({sku.stock})
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      {selected?.kind === "VARIANT" ? (
                        <label className="form-row form-row--wide">
                          گونه
                          <select value={addPieceId} onChange={(e) => setAddPieceId(e.target.value)}>
                            <option value="">گونه</option>
                            {selected.pieces.filter((piece) => piece.isAvailable).map((piece) => (
                              <option key={piece.id} value={piece.id}>{piece.name}</option>
                            ))}
                          </select>
                        </label>
                      ) : null}
                      <button
                        type="button"
                        className="admin-ghost"
                        onClick={() => {
                          if (!selected) return;
                          const current = order.items.map(storedToInput).filter((row): row is CreateOrderItemInput => Boolean(row));
                          let extra: CreateOrderItemInput | null = null;
                          if (selected.kind === "UNIQUE") extra = { kind: "UNIQUE", productId: selected.id };
                          if (selected.kind === "STANDARD" && addSkuId) extra = { kind: "STANDARD", productId: selected.id, skuId: addSkuId, quantity: 1 };
                          if (selected.kind === "VARIANT" && addPieceId) extra = { kind: "VARIANT", productId: selected.id, pieceId: addPieceId };
                          if (!extra) return;
                          saveItems(order, [...current, extra]);
                          setAddProductId("");
                        }}
                      >
                        افزودن به سفارش
                      </button>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
