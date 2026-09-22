"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatToman } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { MoneyField } from "../../components/admin/MoneyField";
import type { ShippingMethod } from "../../lib/types";

type ShippingRow = ShippingMethod & { isActive?: boolean };

const empty = { name: "", priceToman: 0, estimatedDays: 3, isActive: true };

export function AdminShippingPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const list = useQuery({ queryKey: ["admin", "shipping"], queryFn: () => api<ShippingRow[]>("/admin/shipping") });
  const filtered = (list.data ?? []).filter((item) => matchesQuery(query, item.name));

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm(empty);
  }

  const save = useMutation({
    mutationFn: () =>
      api(editing ? `/admin/shipping/${editing}` : "/admin/shipping", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          ...form,
          priceToman: Number(form.priceToman),
          estimatedDays: Number(form.estimatedDays),
        }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "shipping"] });
      closeSheet();
    },
  });

  return (
    <section className="admin-page">
      <AdminListBar
        title="روش‌های ارسال"
        query={query}
        onQuery={setQuery}
        addLabel="روش تازه"
        onAdd={() => {
          setEditing(null);
          setForm(empty);
          setSheetOpen(true);
        }}
      />
      {filtered.length === 0 ? <p className="admin-empty panel">روشی پیدا نشد.</p> : null}
      <div className="admin-cards admin-cards--rows">
        {filtered.map((item) => (
          <article key={item.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-row">
              <h2 className="admin-card-title">{item.name}</h2>
              <span className={`admin-badge${item.isActive === false ? " is-off" : " is-on"}`}>
                {item.isActive === false ? "غیرفعال" : "فعال"}
              </span>
            </div>
            <p className="admin-card-row">
              <strong>{formatToman(item.priceToman)}</strong>
              <span>{item.estimatedDays} روز</span>
            </p>
            <div className="admin-card-actions">
              <button
                type="button"
                onClick={() => {
                  setEditing(item.id);
                  setForm({
                    name: item.name,
                    priceToman: item.priceToman,
                    estimatedDays: item.estimatedDays,
                    isActive: item.isActive !== false,
                  });
                  setSheetOpen(true);
                }}
              >
                ویرایش
              </button>
              <button
                type="button"
                className="is-danger"
                onClick={() => {
                  if (!confirm("این روش ارسال حذف شود؟")) return;
                  api(`/admin/shipping/${item.id}`, { method: "DELETE" }).then(() =>
                    client.invalidateQueries({ queryKey: ["admin", "shipping"] }),
                  );
                }}
              >
                حذف
              </button>
            </div>
          </article>
        ))}
      </div>
      <AdminSheet
        open={sheetOpen}
        title={editing ? "ویرایش ارسال" : "روش ارسال تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={closeSheet}>انصراف</button>
            <button className="wax-seal" form="shipping-form" type="submit" disabled={save.isPending}>
              {editing ? "ذخیره" : "افزودن"}
            </button>
          </>
        }
      >
        <form
          id="shipping-form"
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="form-row form-row--wide">نام<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <MoneyField label="هزینه ارسال" value={form.priceToman} onChange={(priceToman) => setForm({ ...form, priceToman })} />
          <label className="form-row">روز<input type="number" min={1} value={form.estimatedDays} onChange={(e) => setForm({ ...form, estimatedDays: Number(e.target.value) })} /></label>
          <label className="admin-check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            فعال
          </label>
          {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد. دوباره تلاش کنید.")}</p> : null}
        </form>
      </AdminSheet>
    </section>
  );
}
