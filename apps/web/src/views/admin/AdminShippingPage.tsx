"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  CRAFTING_DAYS_SETTING,
  DEFAULT_CRAFTING_DAYS,
  MAX_CRAFTING_DAYS,
  formatToman,
} from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { MoneyField } from "../../components/admin/MoneyField";
import type { ShippingMethod } from "../../lib/types";

type ShippingRow = ShippingMethod & { isActive?: boolean };
type SiteSetting = { key: string; value: string };

const empty = { name: "", priceToman: 0, estimatedDays: 3, isActive: true };

export function AdminShippingPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const list = useQuery({ queryKey: ["admin", "shipping"], queryFn: () => api<ShippingRow[]>("/admin/shipping") });
  const filtered = (list.data ?? []).filter((item) => matchesQuery(query, item.name));
  const settings = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => api<SiteSetting[]>("/admin/settings"),
  });
  const savedCraftingDays =
    settings.data?.find((row) => row.key === CRAFTING_DAYS_SETTING)?.value ?? String(DEFAULT_CRAFTING_DAYS);
  const [craftingDraft, setCraftingDraft] = useState<string | null>(null);
  const craftingDays = craftingDraft ?? savedCraftingDays;

  const saveCraftingDays = useMutation({
    mutationFn: () =>
      api<SiteSetting>("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ key: CRAFTING_DAYS_SETTING, value: craftingDays.trim() }),
      }),
    onSuccess: (saved) => {
      client.setQueryData<SiteSetting[]>(["admin", "settings"], (prev) => [
        ...(prev ?? []).filter((row) => row.key !== CRAFTING_DAYS_SETTING),
        saved,
      ]);
      client.invalidateQueries({ queryKey: ["settings", "crafting"] });
      setCraftingDraft(null);
    },
  });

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
      <article className="admin-card admin-card--plain panel">
        <h2 className="admin-card-title">زمان سفارش ساخت</h2>
        <p className="field-hint">
          کالاهای ناموجود را می‌توان سفارش ساخت داد. این عدد به مشتری نشان می‌دهد ساخت چند روز طول می‌کشد؛ زمان ارسال
          پس از آن حساب می‌شود. سفارش‌های ثبت‌شده زمان خودشان را نگه می‌دارند.
        </p>
        <form
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            saveCraftingDays.mutate();
          }}
        >
          <label className="form-row">
            روز ساخت
            <input
              type="number"
              min={1}
              max={MAX_CRAFTING_DAYS}
              value={craftingDays}
              disabled={settings.isLoading}
              onChange={(e) => setCraftingDraft(e.target.value)}
            />
          </label>
          {saveCraftingDays.isError ? (
            <p className="admin-error">{formatApiError(saveCraftingDays.error, "ذخیره نشد. دوباره تلاش کنید.")}</p>
          ) : null}
          <div className="admin-card-actions">
            <button
              type="submit"
              disabled={settings.isLoading || saveCraftingDays.isPending || craftingDays.trim() === savedCraftingDays}
            >
              {saveCraftingDays.isPending ? "در حال ذخیره…" : "ذخیره زمان ساخت"}
            </button>
          </div>
        </form>
      </article>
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
