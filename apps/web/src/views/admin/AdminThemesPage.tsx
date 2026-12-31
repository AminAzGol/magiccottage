"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { normalizeSlug, THEME_KIND_LABELS, THEME_KINDS, type ThemeKind } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { AdminSearchPick } from "../../components/admin/AdminSearchPick";
import { ListingMediaField } from "../../components/admin/ListingMediaField";
import { AdminMarkdownField } from "../../components/admin/AdminMarkdownField";
import { type MediaItem } from "../../lib/media";
import type { FaqItem, ThemeCard } from "../../lib/types";

type AdminTheme = ThemeCard & {
  products?: { id: string; name: string }[];
  shelfLinks?: { shelf: { id: string; name: string } }[];
};

const empty = {
  slug: "",
  name: "",
  kind: "FANDOM" as ThemeKind,
  intro: "",
  seoContent: "",
  seoTitle: "",
  seoDescription: "",
  sortOrder: 0,
  isActive: true,
  isIndexable: false,
  showInNav: true,
  faq: [] as FaqItem[],
  productIds: [] as string[],
  media: [] as MediaItem[],
};

export function AdminThemesPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const list = useQuery({ queryKey: ["admin", "themes"], queryFn: () => api<AdminTheme[]>("/admin/themes") });
  const products = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => api<{ id: string; name: string; slug: string }[]>("/admin/products"),
  });
  const filtered = (list.data ?? []).filter((item) => matchesQuery(query, item.name, item.slug));

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm(empty);
  }

  const save = useMutation({
    mutationFn: () =>
      api(editing ? `/admin/themes/${editing}` : "/admin/themes", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          slug: form.slug,
          name: form.name,
          kind: form.kind,
          intro: form.intro || null,
          seoContent: form.seoContent || null,
          seoTitle: form.seoTitle || null,
          seoDescription: form.seoDescription || null,
          sortOrder: Number(form.sortOrder),
          isActive: form.isActive,
          isIndexable: form.isIndexable,
          showInNav: form.showInNav,
          faq: form.faq.filter((item) => item.question && item.answer),
          productIds: form.productIds,
          mediaIds: form.media.map((item) => item.id),
        }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "themes"] });
      closeSheet();
    },
  });

  return (
    <section className="admin-page">
      <AdminListBar
        title="تم‌ها"
        query={query}
        onQuery={setQuery}
        searchPlaceholder="نام یا slug"
        addLabel="تم تازه"
        onAdd={() => {
          setEditing(null);
          setForm(empty);
          setSheetOpen(true);
        }}
      />
      <div className="admin-cards">
        {filtered.map((item) => (
          <article key={item.id} className="admin-card panel">
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h2 className="admin-card-title">{item.name}</h2>
                <span className="admin-badge" dir="auto">
                  {item.slug}
                </span>
              </div>
              <div className="admin-card-meta">
                <span className="admin-badge">{THEME_KIND_LABELS[item.kind]}</span>
                <span className={`admin-badge${item.isIndexable ? " is-on" : " is-off"}`}>{item.isIndexable ? "index" : "noindex"}</span>
              </div>
              <div className="admin-card-actions">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(item.id);
                    setForm({
                      slug: item.slug,
                      name: item.name,
                      kind: item.kind,
                      intro: item.intro ?? "",
                      seoContent: item.seoContent ?? "",
                      seoTitle: item.seoTitle ?? "",
                      seoDescription: item.seoDescription ?? "",
                      sortOrder: item.sortOrder,
                      isActive: item.isActive !== false,
                      isIndexable: Boolean(item.isIndexable),
                      showInNav: item.showInNav !== false,
                      faq: Array.isArray(item.faq) ? item.faq : [],
                      productIds: item.products?.map((product) => product.id) ?? [],
                      media: item.media ?? [],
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
                    if (!confirm("این تم حذف شود؟")) return;
                    api(`/admin/themes/${item.id}`, { method: "DELETE" }).then(() =>
                      client.invalidateQueries({ queryKey: ["admin", "themes"] }),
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
        title={editing ? "ویرایش تم" : "تم تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal-ghost" onClick={closeSheet}>
              انصراف
            </button>
            <button className="wax-seal" form="theme-form" type="submit" disabled={save.isPending}>
              ذخیره
            </button>
          </>
        }
      >
        <form
          id="theme-form"
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="form-row">
            نام
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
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
          <label className="form-row">
            نوع
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as ThemeKind })}>
              {THEME_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {THEME_KIND_LABELS[kind]}
                </option>
              ))}
            </select>
          </label>
          <label className="form-row form-row--wide">
            مقدمه
            <textarea value={form.intro} onChange={(e) => setForm({ ...form, intro: e.target.value })} />
          </label>
          <AdminMarkdownField label="راهنمای خرید" value={form.seoContent} onChange={(seoContent) => setForm({ ...form, seoContent })} />
          <label className="form-row">
            عنوان سئو
            <input value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} />
          </label>
          <label className="form-row form-row--wide">
            توضیح سئو
            <input value={form.seoDescription} onChange={(e) => setForm({ ...form, seoDescription: e.target.value })} />
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> فعال
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={form.isIndexable} onChange={(e) => setForm({ ...form, isIndexable: e.target.checked })} /> قابل ایندکس
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={form.showInNav} onChange={(e) => setForm({ ...form, showInNav: e.target.checked })} /> نمایش در منو
          </label>
          <div className="form-row form-row--wide">
            کالاها
            <AdminSearchPick
              multiple
              options={(products.data ?? []).map((product) => ({ value: product.id, label: product.name, keywords: product.slug }))}
              values={form.productIds}
              onChange={(productIds) => setForm({ ...form, productIds })}
              placeholder="انتخاب کالا"
            />
          </div>
          <ListingMediaField value={form.media} onChange={(media) => setForm({ ...form, media })} />
          {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد.")}</p> : null}
        </form>
      </AdminSheet>
    </section>
  );
}
