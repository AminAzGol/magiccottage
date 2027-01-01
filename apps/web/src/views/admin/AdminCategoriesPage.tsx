"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { isMugThemeSlug, normalizeSlug, SHELF_KIND_LABELS, SHELF_KINDS, type ShelfKind } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { ListingMediaField } from "../../components/admin/ListingMediaField";
import { AdminCoverPhoto } from "../../components/admin/AdminCoverPhoto";
import { AdminMarkdownField } from "../../components/admin/AdminMarkdownField";
import { type MediaItem } from "../../lib/media";
import type { Category, FaqItem, ThemeCard } from "../../lib/types";

type AdminTheme = ThemeCard & {
  products?: { id: string; name: string }[];
};

const empty = {
  slug: "",
  name: "",
  description: "",
  sortOrder: 0,
  kind: "PRODUCT_TYPE" as ShelfKind,
  parentId: "",
  isActive: true,
  isIndexable: true,
  showInNav: true,
  intro: "",
  seoContent: "",
  h1: "",
  seoTitle: "",
  seoDescription: "",
  faq: [] as FaqItem[],
  media: [] as MediaItem[],
};

export function AdminCategoriesPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [editingMugTheme, setEditingMugTheme] = useState<AdminTheme | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const list = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });
  const themes = useQuery({ queryKey: ["admin", "themes"], queryFn: () => api<AdminTheme[]>("/admin/themes") });
  const rows = list.data ?? [];
  const mugThemes = (themes.data ?? []).filter((theme) => isMugThemeSlug(theme.slug));
  const types = rows.filter((item) => item.kind !== "SUBCATEGORY");
  const filtered = rows.filter((item) => matchesQuery(query, item.name, item.slug, item.description, item.kind));

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setEditingMugTheme(null);
    setForm(empty);
  }

  const save = useMutation({
    mutationFn: () => {
      if (editingMugTheme) {
        return api(`/admin/themes/${editingMugTheme.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            slug: editingMugTheme.slug,
            name: form.name,
            kind: editingMugTheme.kind,
            intro: form.intro || null,
            seoContent: form.seoContent || null,
            faq: form.faq.filter((item) => item.question && item.answer),
            h1: editingMugTheme.h1 || null,
            seoTitle: editingMugTheme.seoTitle || null,
            seoDescription: editingMugTheme.seoDescription || null,
            mugH1: form.h1 || null,
            mugSeoTitle: form.seoTitle || null,
            sortOrder: editingMugTheme.sortOrder,
            isActive: editingMugTheme.isActive !== false,
            isIndexable: Boolean(editingMugTheme.isIndexable),
            showInNav: editingMugTheme.showInNav !== false,
            productIds: editingMugTheme.products?.map((product) => product.id),
            mediaIds: editingMugTheme.media?.map((item) => item.id),
          }),
        });
      }
      return api(editing ? `/admin/categories/${editing}` : "/admin/categories", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          slug: form.slug,
          name: form.name,
          description: form.description || undefined,
          sortOrder: Number(form.sortOrder),
          kind: form.kind,
          parentId: form.kind === "SUBCATEGORY" ? form.parentId || null : null,
          isActive: form.isActive,
          isIndexable: form.isIndexable,
          showInNav: form.showInNav,
          intro: form.intro || null,
          seoContent: form.seoContent || null,
          h1: form.h1 || null,
          seoTitle: form.seoTitle || null,
          seoDescription: form.seoDescription || null,
          faq: form.faq.filter((item) => item.question && item.answer),
          mediaIds: form.media.map((item) => item.id),
        }),
      });
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "categories"] });
      client.invalidateQueries({ queryKey: ["admin", "themes"] });
      closeSheet();
    },
  });

  function edit(item: Category) {
    setEditingMugTheme(null);
    setEditing(item.id);
    setForm({
      slug: item.slug,
      name: item.name,
      description: item.description ?? "",
      sortOrder: item.sortOrder,
      kind: item.kind ?? "PRODUCT_TYPE",
      parentId: item.parentId ?? "",
      isActive: item.isActive !== false,
      isIndexable: item.isIndexable !== false,
      showInNav: item.showInNav !== false,
      intro: item.intro ?? "",
      seoContent: item.seoContent ?? "",
      h1: item.h1 ?? "",
      seoTitle: item.seoTitle ?? "",
      seoDescription: item.seoDescription ?? "",
      faq: Array.isArray(item.faq) ? item.faq : [],
      media: item.media ?? [],
    });
    setSheetOpen(true);
  }

  function editMugTheme(theme: AdminTheme) {
    setEditing(null);
    setEditingMugTheme(theme);
    setForm({
      ...empty,
      slug: theme.slug,
      name: theme.name,
      kind: "SUBCATEGORY",
      intro: theme.intro ?? "",
      seoContent: theme.seoContent ?? "",
      h1: theme.mugH1 ?? "",
      seoTitle: theme.mugSeoTitle ?? "",
      seoDescription: theme.seoDescription ?? "",
      faq: Array.isArray(theme.faq) ? theme.faq : [],
      media: theme.media ?? [],
    });
    setSheetOpen(true);
  }

  return (
    <section className="admin-page">
      <AdminListBar
        title="قفسه‌ها"
        query={query}
        onQuery={setQuery}
        searchPlaceholder="نام یا slug"
        addLabel="قفسه تازه"
        onAdd={() => {
          setEditing(null);
          setEditingMugTheme(null);
          setForm(empty);
          setSheetOpen(true);
        }}
      />
      {notice ? <p className="admin-error">{notice}</p> : null}
      {filtered.length === 0 ? <p className="admin-empty panel">قفسه‌ای پیدا نشد.</p> : null}
      <div className="admin-cards">
        {types
          .filter((item) => {
            if (filtered.includes(item)) return true;
            if (item.slug === "mugs") return mugThemes.some((theme) => matchesQuery(query, theme.name, theme.slug));
            return (item.children ?? []).some((child) => filtered.some((row) => row.id === child.id));
          })
          .map((item) => (
            <article key={item.id} className="admin-card panel">
              <AdminCoverPhoto listing={item} name={item.name} />
              <div className="admin-card-body">
                <div className="admin-card-row">
                  <h2 className="admin-card-title">{item.name}</h2>
                  <span className="admin-badge" dir="auto">
                    {item.slug}
                  </span>
                </div>
                <div className="admin-card-meta">
                  <span className="admin-badge">{SHELF_KIND_LABELS[item.kind ?? "PRODUCT_TYPE"]}</span>
                  <span className={`admin-badge${item.isIndexable === false ? " is-off" : " is-on"}`}>
                    {item.isIndexable === false ? "noindex" : "index"}
                  </span>
                  <span className="admin-badge">
                    {Math.max(item._count?.primaryProducts ?? 0, item._count?.products ?? 0)} کالا
                  </span>
                </div>
                {(item.slug === "mugs" ? mugThemes : item.children ?? []).map((child) => {
                  if (item.slug === "mugs") {
                    const theme = child as AdminTheme;
                    return (
                      <div key={theme.id} className="admin-card-row">
                        <span>
                          ↳ {theme.name} <span dir="auto">({theme.slug})</span>
                        </span>
                        <button type="button" onClick={() => editMugTheme(theme)}>
                          ویرایش
                        </button>
                      </div>
                    );
                  }
                  const full = rows.find((row) => row.id === child.id) ?? child;
                  return (
                    <div key={child.id} className="admin-card-row">
                      <span>
                        ↳ {full.name} <span dir="auto">({full.slug})</span>
                      </span>
                      <button type="button" onClick={() => edit(full)}>
                        ویرایش
                      </button>
                    </div>
                  );
                })}
                <div className="admin-card-actions">
                  <button type="button" onClick={() => edit(item)}>
                    ویرایش
                  </button>
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => {
                      if (!confirm("این قفسه حذف شود؟")) return;
                      setNotice("");
                      api(`/admin/categories/${item.id}`, { method: "DELETE" })
                        .then(() => client.invalidateQueries({ queryKey: ["admin", "categories"] }))
                        .catch((error) => setNotice(formatApiError(error, "حذف نشد.")));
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
        title={editingMugTheme ? "ویرایش فهرست ماگ" : editing ? "ویرایش قفسه" : "قفسه تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={closeSheet}>
              انصراف
            </button>
            <button className="wax-seal" form="shelf-form" type="submit" disabled={save.isPending}>
              {editing || editingMugTheme ? "ذخیره" : "افزودن"}
            </button>
          </>
        }
      >
        <form
          id="shelf-form"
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
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as ShelfKind })}>
              {SHELF_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {SHELF_KIND_LABELS[kind]}
                </option>
              ))}
            </select>
          </label>
          {form.kind === "SUBCATEGORY" ? (
            <label className="form-row">
              نوع مادر
              <select value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                <option value="">انتخاب</option>
                {rows
                  .filter((item) => item.kind === "PRODUCT_TYPE")
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
              </select>
            </label>
          ) : null}
          <label className="form-row form-row--wide">
            شرح
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <label className="form-row form-row--wide">
            مقدمه
            <textarea value={form.intro} onChange={(e) => setForm({ ...form, intro: e.target.value })} />
          </label>
          <AdminMarkdownField label="راهنمای خرید" value={form.seoContent} onChange={(seoContent) => setForm({ ...form, seoContent })} />
          <label className="form-row">
            عنوان صفحه
            <input value={form.h1} onChange={(e) => setForm({ ...form, h1: e.target.value })} />
          </label>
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
            پرسش‌ها
            {form.faq.map((item, index) => (
              <div key={index}>
                <input
                  placeholder="پرسش"
                  value={item.question}
                  onChange={(e) => {
                    const faq = [...form.faq];
                    faq[index] = { ...faq[index], question: e.target.value };
                    setForm({ ...form, faq });
                  }}
                />
                <textarea
                  placeholder="پاسخ"
                  value={item.answer}
                  onChange={(e) => {
                    const faq = [...form.faq];
                    faq[index] = { ...faq[index], answer: e.target.value };
                    setForm({ ...form, faq });
                  }}
                />
              </div>
            ))}
            <button type="button" onClick={() => setForm({ ...form, faq: [...form.faq, { question: "", answer: "" }] })}>
              پرسش تازه
            </button>
          </div>
          <ListingMediaField value={form.media} onChange={(media) => setForm({ ...form, media })} />
          {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد. دوباره تلاش کنید.")}</p> : null}
        </form>
      </AdminSheet>
    </section>
  );
}
