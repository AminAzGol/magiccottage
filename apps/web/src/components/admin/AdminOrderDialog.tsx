"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IRAN_PROVINCES,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  citiesOf,
  digitsOnly,
  formatJalali,
  formatNumberFa,
  formatToman,
  normalizeIranianMobile,
  sanitizePhoneInput,
  type CreateOrderItemInput,
  type OrderStatus,
} from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { paymentMethodLabel } from "../../lib/payment-method-label";
import type { Order } from "../../lib/types";
import { AdminSheet } from "./AdminSheet";
import { AdminSearchPick } from "./AdminSearchPick";

type AdminProduct = {
  id: string;
  name: string;
  slug?: string;
  kind: "UNIQUE" | "STANDARD" | "VARIANT";
  skus: { id: string; stock: number; optionValues: { label: string }[] }[];
  pieces: { id: string; name: string; isAvailable: boolean }[];
};

type AdminCollection = { id: string; name: string; slug?: string; isActive: boolean };
type ShippingRow = { id: string; name: string; priceToman: number; isActive?: boolean };
type OrderItem = Order["items"][number];
type DraftItem = { key: string; line: CreateOrderItemInput; label: string };

function storedToInput(item: OrderItem): CreateOrderItemInput | null {
  const collectionId = item.collectionId ?? undefined;
  // Keep crafted lines crafted, so saving an edit never tries to reserve stock for them.
  const crafting = item.isCrafted || undefined;
  if (item.pieceId && item.productId) {
    return { kind: "VARIANT", productId: item.productId, pieceId: item.pieceId, collectionId, crafting };
  }
  if (item.skuId && item.productId) {
    return {
      kind: "STANDARD",
      productId: item.productId,
      skuId: item.skuId,
      quantity: item.quantity,
      collectionId,
      crafting,
    };
  }
  if (item.productId) return { kind: "UNIQUE", productId: item.productId, collectionId, crafting };
  return null;
}

function itemLabel(item: OrderItem) {
  const variant = item.pieceName || item.skuLabel;
  const label = variant ? `${item.productName} — ${variant}` : item.productName;
  return item.isCrafted ? `${label} (ساختنی)` : label;
}

function draftsFromOrder(order: Order): DraftItem[] {
  return order.items.flatMap((item) => {
    const line = storedToInput(item);
    return line ? [{ key: item.id, line, label: itemLabel(item) }] : [];
  });
}

function groupItems(items: OrderItem[]) {
  const collections: { id: string; name: string; items: OrderItem[] }[] = [];
  const byId = new Map<string, (typeof collections)[number]>();
  const products: OrderItem[] = [];
  for (const item of items) {
    const collectionId = item.collectionId ?? item.collection?.id ?? null;
    if (!collectionId) {
      products.push(item);
      continue;
    }
    const existing = byId.get(collectionId);
    if (existing) {
      existing.items.push(item);
      continue;
    }
    const group = { id: collectionId, name: item.collection?.name ?? "مجموعه", items: [item] };
    byId.set(collectionId, group);
    collections.push(group);
  }
  return { collections, products };
}

function formFromOrder(order: Order) {
  return {
    fullName: order.fullName,
    phone: order.phone,
    province: order.province,
    city: order.city,
    addressLine: order.addressLine,
    postalCode: order.postalCode,
    notes: order.notes ?? "",
    shippingMethodId: order.shippingMethodId ?? "",
    items: draftsFromOrder(order),
  };
}

function LineRow({
  item,
  price,
}: {
  item: { label: string; quantity: number };
  price?: number;
}) {
  return (
    <li>
      <span>
        {item.label}
        <small> × {formatNumberFa(item.quantity)}</small>
      </span>
      {price != null ? <strong>{formatToman(price)}</strong> : null}
    </li>
  );
}

export type OrderPanel = "view" | "edit" | "status";

export function AdminOrderDialog({
  order,
  panel,
  onPanel,
  onClose,
}: {
  order: Order | null;
  panel: OrderPanel;
  onPanel: (panel: OrderPanel) => void;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const editing = panel === "edit";
  const changingStatus = panel === "status";
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [form, setForm] = useState(() => (order ? formFromOrder(order) : null));
  const [nextStatus, setNextStatus] = useState<OrderStatus>("PENDING_REVIEW");
  const [addProductId, setAddProductId] = useState("");
  const [addSkuId, setAddSkuId] = useState("");
  const [addPieceId, setAddPieceId] = useState("");

  const products = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => api<AdminProduct[]>("/admin/products"),
    enabled: Boolean(order),
  });
  const collections = useQuery({
    queryKey: ["admin", "collections"],
    queryFn: () => api<AdminCollection[]>("/admin/collections"),
    enabled: Boolean(order) && editing,
  });
  const shipping = useQuery({
    queryKey: ["admin", "shipping"],
    queryFn: () => api<ShippingRow[]>("/admin/shipping"),
    enabled: Boolean(order) && editing,
  });

  useEffect(() => {
    setStatusNotice(null);
  }, [order?.id]);

  useEffect(() => {
    setSaveError(null);
    setAddProductId("");
    setAddSkuId("");
    setAddPieceId("");
    setForm(order ? formFromOrder(order) : null);
    setNextStatus((order?.status as OrderStatus | undefined) ?? "PENDING_REVIEW");
  }, [order?.id, panel]);

  const cities = useMemo(() => citiesOf(form?.province ?? ""), [form?.province]);
  const selected = (products.data ?? []).find((product) => product.id === addProductId);

  if (!order) return null;

  const currentOrder = order;
  const grouped = groupItems(currentOrder.items);
  const status = currentOrder.status as OrderStatus;

  function startEdit() {
    setForm(formFromOrder(currentOrder));
    setSaveError(null);
    onPanel("edit");
  }

  function startStatus() {
    setNextStatus(currentOrder.status as OrderStatus);
    setSaveError(null);
    onPanel("status");
  }

  function addDraft(line: CreateOrderItemInput, label: string) {
    setForm((current) =>
      current ? { ...current, items: [...current.items, { key: crypto.randomUUID(), line, label }] } : current,
    );
  }

  async function save() {
    if (!form) return;
    setSaving(true);
    setSaveError(null);
    try {
      await api(`/admin/orders/${currentOrder.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: form.fullName,
          phone: normalizeIranianMobile(form.phone) ?? form.phone,
          province: form.province,
          city: form.city,
          addressLine: form.addressLine,
          postalCode: form.postalCode,
          notes: form.notes.trim() ? form.notes : null,
          shippingMethodId: form.shippingMethodId,
          items: form.items.map((item) => item.line),
        }),
      });
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "orders"] }),
        client.invalidateQueries({ queryKey: ["admin", "products"] }),
      ]);
      onPanel("view");
    } catch (error) {
      setSaveError(formatApiError(error, "ذخیره نشد. دوباره تلاش کنید."));
    } finally {
      setSaving(false);
    }
  }

  async function saveStatus() {
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await api<Order & { torobPayWarning?: string }>(`/admin/orders/${currentOrder.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin", "orders"] }),
        client.invalidateQueries({ queryKey: ["admin", "products"] }),
        client.invalidateQueries({ queryKey: ["admin", "payment-audits"] }),
      ]);
      if (saved.torobPayWarning) setStatusNotice(saved.torobPayWarning);
      else if (saved.status !== "CANCELLED") setStatusNotice(null);
      onPanel("view");
    } catch (error) {
      setSaveError(formatApiError(error, "تغییر وضعیت ممکن نشد."));
    } finally {
      setSaving(false);
    }
  }

  const title = changingStatus ? `وضعیت ${order.code}` : editing ? `ویرایش ${order.code}` : order.code;

  return (
    <AdminSheet
      open
      title={title}
      onClose={onClose}
      footer={
        editing || changingStatus ? (
          <>
            {saveError ? <p className="admin-error">{saveError}</p> : null}
            <button type="button" className="wax-seal wax-seal--ghost" onClick={() => onPanel("view")} disabled={saving}>
              انصراف
            </button>
            <button
              className="wax-seal"
              form={editing ? "order-edit-form" : "order-status-form"}
              type="submit"
              disabled={saving}
            >
              {saving ? "در حال ذخیره…" : "ذخیره"}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={startStatus}>
              تغییر وضعیت
            </button>
            <button type="button" className="wax-seal" onClick={startEdit}>
              ویرایش سفارش
            </button>
          </>
        )
      }
    >
      {statusNotice ? (
        <p className="admin-warning" role="alert">
          {statusNotice}
        </p>
      ) : null}
      {changingStatus ? (
        <form
          id="order-status-form"
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            saveStatus();
          }}
        >
          <label className="admin-field">
            وضعیت سفارش
            <select className="admin-status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value as OrderStatus)}>
              {ORDER_STATUSES.map((value) => (
                <option key={value} value={value}>{ORDER_STATUS_LABELS[value]}</option>
              ))}
            </select>
          </label>
        </form>
      ) : editing && form ? (
        <form
          id="order-edit-form"
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <label className="form-row form-row--wide">
            نام گیرنده
            <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </label>
          <label className="form-row">
            تلفن
            <input
              dir="ltr"
              inputMode="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: sanitizePhoneInput(e.target.value) })}
            />
          </label>
          <label className="form-row">
            استان
            <select
              value={form.province}
              onChange={(e) => {
                const province = e.target.value;
                const nextCities = citiesOf(province);
                setForm({
                  ...form,
                  province,
                  city: nextCities.includes(form.city) ? form.city : nextCities[0] ?? "",
                });
              }}
            >
              {IRAN_PROVINCES.map((item) => (
                <option key={item.name} value={item.name}>{item.name}</option>
              ))}
            </select>
          </label>
          <label className="form-row">
            شهر
            <select value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}>
              {cities.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </label>
          <label className="form-row form-row--wide">
            نشانی
            <textarea rows={3} value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} />
          </label>
          <label className="form-row">
            کد پستی (اختیاری)
            <input
              dir="ltr"
              inputMode="numeric"
              value={form.postalCode}
              onChange={(e) => setForm({ ...form, postalCode: digitsOnly(e.target.value, 10) })}
            />
          </label>
          <label className="form-row form-row--wide">
            یادداشت
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </label>
          <label className="form-row form-row--wide">
            روش ارسال
            <select value={form.shippingMethodId} onChange={(e) => setForm({ ...form, shippingMethodId: e.target.value })}>
              <option value="">انتخاب روش ارسال</option>
              {(shipping.data ?? []).map((method) => (
                <option key={method.id} value={method.id}>
                  {method.name} — {formatToman(method.priceToman)}
                  {method.isActive === false ? " (غیرفعال)" : ""}
                </option>
              ))}
            </select>
          </label>

          <section className="admin-order-block">
            <h3>اقلام سفارش</h3>
            {form.items.length === 0 ? <p className="admin-order-empty">قلمی در این سفارش نیست.</p> : null}
            <ul className="admin-order-items">
              {form.items.map((item) => (
                <li key={item.key}>
                  <span>
                    {item.label}
                    {item.line.kind === "COLLECTION" ? <small> — خرید کل مجموعه</small> : null}
                    {item.line.kind === "STANDARD" ? (
                      <input
                        className="admin-order-qty"
                        type="number"
                        min={1}
                        max={99}
                        value={item.line.quantity}
                        onChange={(e) => {
                          const quantity = Math.max(1, Math.min(99, Number(e.target.value) || 1));
                          setForm({
                            ...form,
                            items: form.items.map((row) =>
                              row.key === item.key && row.line.kind === "STANDARD"
                                ? { ...row, line: { ...row.line, quantity } }
                                : row,
                            ),
                          });
                        }}
                      />
                    ) : (
                      <small> × {formatNumberFa(1)}</small>
                    )}
                  </span>
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => setForm({ ...form, items: form.items.filter((row) => row.key !== item.key) })}
                  >
                    حذف
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <div className="form-row form-row--wide">
            افزودن کالا
            <AdminSearchPick
              options={(products.data ?? []).map((product) => ({
                value: product.id,
                label: product.name,
                keywords: product.slug,
              }))}
              values={addProductId ? [addProductId] : []}
              onChange={(ids) => {
                const id = ids[0] ?? "";
                setAddProductId(id);
                setAddSkuId("");
                setAddPieceId("");
                const product = (products.data ?? []).find((row) => row.id === id);
                if (product?.kind === "UNIQUE") {
                  addDraft({ kind: "UNIQUE", productId: product.id }, product.name);
                  setAddProductId("");
                }
              }}
              placeholder="جستجوی کالا"
            />
          </div>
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
          {selected && selected.kind !== "UNIQUE" ? (
            <button
              type="button"
              className="admin-ghost"
              onClick={() => {
                if (!selected) return;
                let extra: CreateOrderItemInput | null = null;
                let label = selected.name;
                if (selected.kind === "STANDARD" && addSkuId) {
                  extra = { kind: "STANDARD", productId: selected.id, skuId: addSkuId, quantity: 1 };
                  const sku = selected.skus.find((row) => row.id === addSkuId);
                  const skuLabel = sku?.optionValues.map((value) => value.label).join(" / ");
                  if (skuLabel) label = `${selected.name} — ${skuLabel}`;
                }
                if (selected.kind === "VARIANT" && addPieceId) {
                  extra = { kind: "VARIANT", productId: selected.id, pieceId: addPieceId };
                  const piece = selected.pieces.find((row) => row.id === addPieceId);
                  if (piece) label = `${selected.name} — ${piece.name}`;
                }
                if (!extra) return;
                addDraft(extra, label);
                setAddProductId("");
                setAddSkuId("");
                setAddPieceId("");
              }}
            >
              افزودن کالا
            </button>
          ) : null}
          <div className="form-row form-row--wide">
            افزودن مجموعه
            <AdminSearchPick
              options={(collections.data ?? []).filter((item) => item.isActive).map((collection) => ({
                value: collection.id,
                label: collection.name,
                keywords: collection.slug,
              }))}
              values={[]}
              onChange={(ids) => {
                const collection = (collections.data ?? []).find((item) => item.id === ids[0]);
                if (!collection) return;
                addDraft({ kind: "COLLECTION", collectionId: collection.id }, collection.name);
              }}
              placeholder="جستجوی مجموعه"
            />
          </div>
        </form>
      ) : (
        <div className="admin-order-detail admin-order-detail--sheet" data-status={order.status}>
          <div className="admin-order-head">
            <span className="admin-badge admin-badge--status">
              {ORDER_STATUS_LABELS[status] ?? order.status}
            </span>
            {order.isCrafting ? (
              <span className="admin-badge admin-badge--crafting">
                سفارش ساخت{order.craftingDays ? ` · ${formatNumberFa(order.craftingDays)} روز` : ""}
              </span>
            ) : null}
            <span className="admin-order-meta">{formatJalali(order.createdAt)}</span>
            <span className="admin-order-meta">{order.paidAt ? "پرداخت آنلاین شده" : "پرداخت نشده"}</span>
            <span className={`admin-badge${order.paidAt && order.paymentProvider ? " is-on" : " is-off"}`}>
              {paymentMethodLabel(order)}
            </span>
          </div>
          <section className="admin-order-block">
            <h3>نشانی</h3>
            <p className="admin-order-address">
              {order.fullName} — <span dir="ltr">{order.phone}</span>
              <br />
              {order.province}، {order.city}
              <br />
              {order.addressLine}
              {order.postalCode ? (
                <>
                  <br />
                  کد پستی: <span dir="ltr">{order.postalCode}</span>
                </>
              ) : null}
            </p>
            {order.notes ? <p className="admin-order-notes">یادداشت: {order.notes}</p> : null}
            <p className="admin-order-shipping">ارسال: {order.shippingName} — {formatToman(order.shippingToman)}</p>
          </section>
          {grouped.collections.map((collection) => (
            <section key={collection.id} className="admin-order-block admin-order-collection">
              <h3>مجموعهٔ {collection.name}</h3>
              <ul className="admin-order-items">
                {collection.items.map((item) => (
                  <LineRow
                    key={item.id}
                    item={{ label: itemLabel(item), quantity: item.quantity }}
                    price={item.lineTotalToman ?? item.unitPriceToman * item.quantity}
                  />
                ))}
              </ul>
            </section>
          ))}
          {grouped.products.length > 0 || grouped.collections.length === 0 ? (
            <section className="admin-order-block">
              <h3>کالاها</h3>
              {grouped.products.length > 0 ? (
                <ul className="admin-order-items">
                  {grouped.products.map((item) => (
                    <LineRow
                      key={item.id}
                      item={{ label: itemLabel(item), quantity: item.quantity }}
                      price={item.lineTotalToman ?? item.unitPriceToman * item.quantity}
                    />
                  ))}
                </ul>
              ) : (
                <p className="admin-order-empty">قلمی در این سفارش نیست.</p>
              )}
            </section>
          ) : null}
          <p className="admin-order-total">
            <span>جمع کالاها</span>
            <strong>{formatToman(order.subtotalToman)}</strong>
          </p>
          <p className="admin-order-total">
            <span>مبلغ کل</span>
            <strong>{formatToman(order.totalToman)}</strong>
          </p>
        </div>
      )}
    </AdminSheet>
  );
}
