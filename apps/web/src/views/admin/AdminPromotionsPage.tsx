"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatJalali, formatToman } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { MoneyField } from "../../components/admin/MoneyField";
import type { Category } from "../../lib/types";

const HOME_PROMO_KEY = "home.promoText";

type SiteSetting = { key: string; value: string };

type AdminPromotion = {
  id: string;
  title: string;
  percent: number | null;
  amountToman: number | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  shelfId: string | null;
  collectionId: string | null;
  shelf: { id: string; name: string } | null;
  collection: { id: string; name: string } | null;
};

type CollectionRow = { id: string; name: string; shelfId: string };

const empty = {
  title: "",
  mode: "percent" as "percent" | "amount",
  percent: 10 as number | "",
  amountToman: 0,
  startsAt: "",
  endsAt: "",
  isActive: true,
  target: "shelf" as "shelf" | "collection",
  shelfId: "",
  collectionId: "",
};

function toDatetimeLocal(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDatetimeLocal(value: string) {
  if (!value) return null;
  return new Date(value).toISOString();
}

export function AdminPromotionsPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const list = useQuery({
    queryKey: ["admin", "promotions"],
    queryFn: () => api<AdminPromotion[]>("/admin/promotions"),
  });
  const shelves = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });
  const collections = useQuery({
    queryKey: ["admin", "collections"],
    queryFn: () => api<CollectionRow[]>("/admin/collections"),
  });
  const settings = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => api<SiteSetting[]>("/admin/settings"),
  });
  const savedHomePromo = settings.data?.find((row) => row.key === HOME_PROMO_KEY)?.value ?? "";
  const [homePromoDraft, setHomePromoDraft] = useState<string | null>(null);
  const homePromoText = homePromoDraft ?? savedHomePromo;
  const homePromoDirty = homePromoText.trim() !== savedHomePromo;

  const filtered = (list.data ?? []).filter((item) => {
    if (statusFilter === "active" && !item.isActive) return false;
    if (statusFilter === "inactive" && item.isActive) return false;
    return matchesQuery(query, item.title, item.shelf?.name, item.collection?.name);
  });

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm({ ...empty, shelfId: shelves.data?.[0]?.id ?? "" });
  }

  const save = useMutation({
    mutationFn: () =>
      api(editing ? `/admin/promotions/${editing}` : "/admin/promotions", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          title: form.title,
          percent: form.mode === "percent" ? Number(form.percent) : null,
          amountToman: form.mode === "amount" ? Number(form.amountToman) : null,
          startsAt: fromDatetimeLocal(form.startsAt),
          endsAt: fromDatetimeLocal(form.endsAt),
          isActive: form.isActive,
          shelfId: form.target === "shelf" ? form.shelfId : null,
          collectionId: form.target === "collection" ? form.collectionId : null,
        }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "promotions"] });
      closeSheet();
    },
  });

  const saveHomePromo = useMutation({
    mutationFn: () =>
      api<SiteSetting>("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ key: HOME_PROMO_KEY, value: homePromoText.trim() }),
      }),
    onSuccess: (saved) => {
      client.setQueryData<SiteSetting[]>(["admin", "settings"], (prev) => {
        const rows = prev ?? [];
        return [...rows.filter((row) => row.key !== HOME_PROMO_KEY), saved];
      });
      setHomePromoDraft(null);
    },
  });

  return (
    <section className="admin-page">
      <article className="admin-card admin-card--plain panel">
        <h2 className="admin-card-title">بنر صفحهٔ اصلی</h2>
        <p className="field-hint">این متن روی قهرمان خانه دیده می‌شود و قیمت‌ها را عوض نمی‌کند. خالی بگذارید تا پنهان شود.</p>
        <form
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            saveHomePromo.mutate();
          }}
        >
          <label className="form-row form-row--wide">
            متن پروموشن
            <input
              maxLength={200}
              value={homePromoText}
              disabled={settings.isLoading}
              onChange={(e) => setHomePromoDraft(e.target.value)}
            />
          </label>
          {saveHomePromo.isError ? <p className="admin-error">{formatApiError(saveHomePromo.error, "ذخیره نشد. دوباره تلاش کنید.")}</p> : null}
          <div className="admin-card-actions">
            <button type="submit" disabled={settings.isLoading || saveHomePromo.isPending || !homePromoDirty}>
              {saveHomePromo.isPending ? "در حال ذخیره…" : "ذخیره بنر"}
            </button>
          </div>
        </form>
      </article>
      <AdminListBar
        title="پروموشن‌ها"
        query={query}
        onQuery={setQuery}
        addLabel="پروموشن تازه"
        onAdd={() => {
          setEditing(null);
          setForm({ ...empty, shelfId: shelves.data?.[0]?.id ?? "" });
          setSheetOpen(true);
        }}
      >
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">همه وضعیت‌ها</option>
          <option value="active">فعال</option>
          <option value="inactive">غیرفعال</option>
        </select>
      </AdminListBar>
      {filtered.length === 0 ? <p className="admin-empty panel">پروموشنی پیدا نشد.</p> : null}
      <div className="admin-cards admin-cards--rows">
        {filtered.map((item) => (
          <article key={item.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-row">
              <h2 className="admin-card-title">{item.title}</h2>
              <span className={`admin-badge${item.isActive ? " is-on" : " is-off"}`}>
                {item.isActive ? "فعال" : "غیرفعال"}
              </span>
            </div>
            <p className="admin-card-row">
              <strong>
                {item.percent ? `${item.percent}٪` : item.amountToman ? formatToman(item.amountToman) : "—"}
              </strong>
              <span>{item.shelf?.name ?? item.collection?.name}</span>
            </p>
            <p className="admin-card-row">
              {item.startsAt ? formatJalali(item.startsAt) : "بدون شروع"}
              {" تا "}
              {item.endsAt ? formatJalali(item.endsAt) : "باز"}
            </p>
            <div className="admin-card-actions">
              <button
                type="button"
                onClick={() => {
                  setEditing(item.id);
                  setForm({
                    title: item.title,
                    mode: item.percent ? "percent" : "amount",
                    percent: item.percent ?? 10,
                    amountToman: item.amountToman ?? 0,
                    startsAt: toDatetimeLocal(item.startsAt),
                    endsAt: toDatetimeLocal(item.endsAt),
                    isActive: item.isActive,
                    target: item.shelfId ? "shelf" : "collection",
                    shelfId: item.shelfId ?? "",
                    collectionId: item.collectionId ?? "",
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
                  if (!confirm("این پروموشن حذف شود؟")) return;
                  api(`/admin/promotions/${item.id}`, { method: "DELETE" }).then(() =>
                    client.invalidateQueries({ queryKey: ["admin", "promotions"] }),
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
        title={editing ? "ویرایش پروموشن" : "پروموشن تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={closeSheet}>انصراف</button>
            <button className="wax-seal" form="promo-form" type="submit" disabled={save.isPending}>
              {editing ? "ذخیره" : "افزودن"}
            </button>
          </>
        }
      >
        <form
          id="promo-form"
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="form-row form-row--wide">عنوان<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <div className="admin-kind-block form-row--wide">
            <span className="admin-field">نوع تخفیف</span>
            <div className="admin-kind-tabs admin-kind-tabs--2">
              <button type="button" className={form.mode === "percent" ? "is-on" : ""} onClick={() => setForm({ ...form, mode: "percent" })}>
                درصد
              </button>
              <button type="button" className={form.mode === "amount" ? "is-on" : ""} onClick={() => setForm({ ...form, mode: "amount" })}>
                مبلغ
              </button>
            </div>
          </div>
          {form.mode === "percent" ? (
            <label className="form-row">
              درصد
              <input type="number" min={1} max={90} value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value === "" ? "" : Number(e.target.value) })} />
            </label>
          ) : (
            <MoneyField label="مبلغ تخفیف" value={form.amountToman} onChange={(amountToman) => setForm({ ...form, amountToman })} />
          )}
          <div className="admin-kind-block form-row--wide">
            <span className="admin-field">اعمال روی</span>
            <div className="admin-kind-tabs admin-kind-tabs--2">
              <button type="button" className={form.target === "shelf" ? "is-on" : ""} onClick={() => setForm({ ...form, target: "shelf", collectionId: "" })}>
                قفسه
              </button>
              <button type="button" className={form.target === "collection" ? "is-on" : ""} onClick={() => setForm({ ...form, target: "collection", shelfId: "" })}>
                مجموعه
              </button>
            </div>
          </div>
          {form.target === "shelf" ? (
            <label className="form-row form-row--wide">
              قفسه
              <select value={form.shelfId} onChange={(e) => setForm({ ...form, shelfId: e.target.value })}>
                <option value="">انتخاب</option>
                {(shelves.data ?? []).map((shelf) => (
                  <option key={shelf.id} value={shelf.id}>{shelf.name}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="form-row form-row--wide">
              مجموعه
              <select value={form.collectionId} onChange={(e) => setForm({ ...form, collectionId: e.target.value })}>
                <option value="">انتخاب</option>
                {(collections.data ?? []).map((collection) => (
                  <option key={collection.id} value={collection.id}>{collection.name}</option>
                ))}
              </select>
            </label>
          )}
          <label className="form-row">شروع<input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label>
          <label className="form-row">پایان<input type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label>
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
