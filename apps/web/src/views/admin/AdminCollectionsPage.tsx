"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatToman, normalizeSlug } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { AdminSearchPick } from "../../components/admin/AdminSearchPick";
import { ListingMediaField } from "../../components/admin/ListingMediaField";
import { AdminCoverPhoto } from "../../components/admin/AdminCoverPhoto";
import { type MediaItem } from "../../lib/media";
import type { Category } from "../../lib/types";

type AdminCollection = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  media?: MediaItem[];
  discountPercent: number | null;
  sortOrder: number;
  isActive: boolean;
  shelfId: string | null;
  shelf: { id: string; name: string } | null;
  isIndexable?: boolean;
  warning?: string | null;
  products: { id: string; name: string }[];
};

type ProductPick = { id: string; name: string; slug: string; shelves?: { id: string }[] };

const empty = {
  slug: "",
  name: "",
  description: "",
  imageUrl: "",
  media: [] as MediaItem[],
  discountPercent: "" as number | "",
  sortOrder: 0,
  isActive: true,
  shelfId: "",
  isIndexable: true,
  productIds: [] as string[],
};

export function AdminCollectionsPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [shelfFilter, setShelfFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const list = useQuery({
    queryKey: ["admin", "collections"],
    queryFn: () => api<AdminCollection[]>("/admin/collections"),
  });
  const shelves = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: () => api<ProductPick[]>("/admin/products") });

  const filtered = (list.data ?? []).filter((item) => {
    if (shelfFilter !== "all" && item.shelfId !== shelfFilter) return false;
    if (statusFilter === "active" && !item.isActive) return false;
    if (statusFilter === "inactive" && item.isActive) return false;
    return matchesQuery(query, item.name, item.slug, item.shelf?.name);
  });

  const productOptions = (() => {
    const byId = new Map<string, { value: string; label: string; keywords?: string }>();
    for (const product of products.data ?? []) {
      byId.set(product.id, {
        value: product.id,
        label: product.name,
        keywords: product.slug,
      });
    }
    const current = (list.data ?? []).find((item) => item.id === editing);
    for (const product of current?.products ?? []) {
      if (!byId.has(product.id)) byId.set(product.id, { value: product.id, label: product.name });
    }
    return [...byId.values()];
  })();

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm(empty);
  }

  const save = useMutation({
    mutationFn: () =>
      api(editing ? `/admin/collections/${editing}` : "/admin/collections", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          slug: form.slug,
          name: form.name,
          description: form.description || undefined,
          discountPercent: form.discountPercent === "" ? null : Number(form.discountPercent),
          sortOrder: Number(form.sortOrder),
          isActive: form.isActive,
          shelfId: form.shelfId || null,
          isIndexable: form.isIndexable,
          productIds: form.productIds,
          mediaIds: form.media.map((item) => item.id),
        }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "collections"] });
      closeSheet();
    },
  });

  return (
    <section className="admin-page">
      <AdminListBar
        title="مجموعه‌ها"
        query={query}
        onQuery={setQuery}
        searchPlaceholder="نام مجموعه یا قفسه"
        addLabel="مجموعه تازه"
        onAdd={() => {
          setEditing(null);
          setForm(empty);
          setSheetOpen(true);
        }}
      >
        <select value={shelfFilter} onChange={(event) => setShelfFilter(event.target.value)}>
          <option value="all">همه قفسه‌ها</option>
          {(shelves.data ?? []).map((shelf) => (
            <option key={shelf.id} value={shelf.id}>{shelf.name}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">همه وضعیت‌ها</option>
          <option value="active">فعال</option>
          <option value="inactive">غیرفعال</option>
        </select>
      </AdminListBar>
      {filtered.length === 0 ? <p className="admin-empty panel">مجموعه‌ای پیدا نشد.</p> : null}
      <div className="admin-cards">
        {filtered.map((item) => (
          <article key={item.id} className="admin-card panel">
            <AdminCoverPhoto listing={item} name={item.name} />
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h2 className="admin-card-title">{item.name}</h2>
                <span className={`admin-badge${item.isActive ? " is-on" : " is-off"}`}>
                  {item.isActive ? "فعال" : "غیرفعال"}
                </span>
              </div>
              <div className="admin-card-meta">
                <span className="admin-badge">{item.shelf?.name ?? "بدون قفسه"}</span>
                <span className="admin-badge">{item.products.length} کالا</span>
                {item.isActive && (item.products.length < 3 || item.products.length > 7) ? (
                  <span className="admin-badge is-off">خارج از بازهٔ ۳ تا ۷</span>
                ) : null}
              </div>
              {item.discountPercent ? (
                <p className="admin-card-row">تخفیف مجموعه {item.discountPercent}٪</p>
              ) : null}
              <div className="admin-card-actions">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(item.id);
                    setForm({
                      slug: item.slug,
                      name: item.name,
                      description: item.description ?? "",
                      imageUrl: item.imageUrl ?? "",
                      media: item.media ?? [],
                      discountPercent: item.discountPercent ?? "",
                      sortOrder: item.sortOrder,
                      isActive: item.isActive,
                      shelfId: item.shelfId ?? "",
                      isIndexable: item.isIndexable !== false,
                      productIds: item.products.map((product) => product.id),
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
                    if (!confirm("این مجموعه حذف شود؟")) return;
                    api(`/admin/collections/${item.id}`, { method: "DELETE" }).then(() =>
                      client.invalidateQueries({ queryKey: ["admin", "collections"] }),
                    );
                  }}
                >
                  حذف
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      <AdminSheet
        open={sheetOpen}
        title={editing ? "ویرایش مجموعه" : "مجموعه تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={closeSheet}>انصراف</button>
            <button className="wax-seal" form="collection-form" type="submit" disabled={save.isPending}>
              {editing ? "ذخیره" : "افزودن"}
            </button>
          </>
        }
      >
        <form
          id="collection-form"
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="form-row">نام<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="form-row">
            slug
            <input
              value={form.slug}
              dir="auto"
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              onBlur={(e) => {
                const next = normalizeSlug(e.target.value);
                if (next) setForm({ ...form, slug: next });
              }}
            />
          </label>
          <p className="field-hint">مجموعه = ست هماهنگ ۳ تا ۷ قلم که با هم ساخته شده‌اند و قرار است با هم خریداری شوند</p>
          <label className="form-row form-row--wide">شرح<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <label className="form-row">
            قفسه (اختیاری)
            <select value={form.shelfId} onChange={(e) => setForm({ ...form, shelfId: e.target.value })}>
              <option value="">بدون قفسه</option>
              {(shelves.data ?? []).map((shelf) => (
                <option key={shelf.id} value={shelf.id}>{shelf.name}</option>
              ))}
            </select>
          </label>
          {form.isActive && (form.productIds.length < 3 || form.productIds.length > 7) ? (
            <p className="admin-error">مجموعهٔ فعال بهتر است ۳ تا ۷ قلم داشته باشد.</p>
          ) : null}
          <label className="form-row">
            تخفیف٪
            <input
              type="number"
              min={0}
              max={90}
              value={form.discountPercent}
              onChange={(e) => setForm({ ...form, discountPercent: e.target.value === "" ? "" : Number(e.target.value) })}
            />
            {form.discountPercent !== "" ? (
              <span className="field-hint">مثال: روی کالای ۱۰۰٬۰۰۰ تومان می‌شود {formatToman(Math.round(100000 * (1 - Number(form.discountPercent) / 100)))}</span>
            ) : null}
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            فعال
          </label>
          <ListingMediaField value={form.media} onChange={(media) => setForm({ ...form, media })} />
          {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد. دوباره تلاش کنید.")}</p> : null}
          <div className="form-row form-row--wide">
            کالاهای مجموعه
            <AdminSearchPick
              multiple
              options={productOptions}
              values={form.productIds}
              onChange={(productIds) => setForm({ ...form, productIds })}
              placeholder="جستجوی کالا برای افزودن"
              requireQuery
            />
          </div>
        </form>
      </AdminSheet>
    </section>
  );
}
