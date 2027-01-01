"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { normalizeSlug, THEME_KIND_LABELS, THEME_KINDS, type ThemeKind } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { AdminSearchPick } from "../../components/admin/AdminSearchPick";
import { AdminCoverPhoto } from "../../components/admin/AdminCoverPhoto";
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
  h1: "",
  seoTitle: "",
  seoDescription: "",
  mugH1: "",
  mugSeoTitle: "",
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
  const [notice, setNotice] = useState("");
  const list = useQuery({ queryKey: ["admin", "themes"], queryFn: () => api<AdminTheme[]>("/admin/themes") });
  const products = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => api<{ id: string; name: string; slug: string }[]>("/admin/products"),
  });
  const filtered = (list.data ?? []).filter((item) => matchesQuery(query, item.name, item.slug, THEME_KIND_LABELS[item.kind]));
  const productOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string; keywords?: string }>();
    for (const theme of list.data ?? []) {
      for (const product of theme.products ?? []) {
        map.set(product.id, { value: product.id, label: product.name });
      }
    }
    for (const product of products.data ?? []) {
      map.set(product.id, { value: product.id, label: product.name, keywords: product.slug });
    }
    return [...map.values()];
  }, [list.data, products.data]);

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm(empty);
  }

  function edit(item: AdminTheme) {
    setEditing(item.id);
    setForm({
      slug: item.slug,
      name: item.name,
      kind: item.kind,
      intro: item.intro ?? "",
      seoContent: item.seoContent ?? "",
      h1: item.h1 ?? "",
      seoTitle: item.seoTitle ?? "",
      seoDescription: item.seoDescription ?? "",
      mugH1: item.mugH1 ?? "",
      mugSeoTitle: item.mugSeoTitle ?? "",
      sortOrder: item.sortOrder,
      isActive: item.isActive !== false,
      isIndexable: Boolean(item.isIndexable),
      showInNav: item.showInNav !== false,
      faq: Array.isArray(item.faq) ? item.faq : [],
      productIds: item.products?.map((product) => product.id) ?? [],
      media: item.media ?? [],
    });
    setSheetOpen(true);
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
          h1: form.h1 || null,
          seoTitle: form.seoTitle || null,
          seoDescription: form.seoDescription || null,
          mugH1: form.mugH1 || null,
          mugSeoTitle: form.mugSeoTitle || null,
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
      {notice ? <p className="admin-error">{notice}</p> : null}
      {list.isLoading ? <p className="admin-empty panel">در حال خواندن تم‌ها…</p> : null}
      {list.isError ? <p className="admin-empty panel">خواندن تم‌ها ممکن نشد.</p> : null}
      {!list.isLoading && !list.isError && filtered.length === 0 ? <p className="admin-empty panel">تمی پیدا نشد.</p> : null}
      <div className="admin-cards">
        {filtered.map((item) => (
          <article key={item.id} className="admin-card panel">
            <AdminCoverPhoto listing={item} name={item.name} />
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h2 className="admin-card-title">{item.name}</h2>
                <span className={`admin-badge${item.isActive === false ? " is-off" : " is-on"}`}>
                  {item.isActive === false ? "غیرفعال" : "فعال"}
                </span>
              </div>
              <div className="admin-card-meta">
                <span className="admin-badge" dir="auto">
                  {item.slug}
                </span>
                <span className="admin-badge">{THEME_KIND_LABELS[item.kind]}</span>
                <span className={`admin-badge${item.isIndexable ? " is-on" : " is-off"}`}>{item.isIndexable ? "index" : "noindex"}</span>
                <span className="admin-badge">{item.products?.length ?? 0} کالا</span>
                {item.showInNav === false ? <span className="admin-badge is-off">خارج از منو</span> : null}
              </div>
              <div className="admin-card-actions">
                <button type="button" onClick={() => edit(item)}>
                  ویرایش
                </button>
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => {
                    if (!confirm("این تم حذف شود؟")) return;
                    setNotice("");
                    api(`/admin/themes/${item.id}`, { method: "DELETE" })
                      .then(() => client.invalidateQueries({ queryKey: ["admin", "themes"] }))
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
        title={editing ? "ویرایش تم" : "تم تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={closeSheet}>
              انصراف
            </button>
            <button className="wax-seal" form="theme-form" type="submit" disabled={save.isPending}>
              {editing ? "ذخیره" : "افزودن"}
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
          <label className="form-row">
            ترتیب
            <input
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
            />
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
          <label className="form-row">
            عنوان صفحه ماگ
            <input value={form.mugH1} onChange={(e) => setForm({ ...form, mugH1: e.target.value })} />
          </label>
          <label className="form-row">
            عنوان سئو ماگ
            <input value={form.mugSeoTitle} onChange={(e) => setForm({ ...form, mugSeoTitle: e.target.value })} />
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
              <div key={index} className="admin-faq-item">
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
          <div className="form-row form-row--wide">
            کالاها
            <AdminSearchPick
              multiple
              wrapChips
              showKeywords
              requireQuery
              options={productOptions}
              values={form.productIds}
              onChange={(productIds) => setForm({ ...form, productIds })}
              placeholder="جستجوی کالا برای افزودن"
            />
          </div>
          <ListingMediaField
            value={form.media}
            onChange={(media) => setForm({ ...form, media })}
            hint="اولین پرونده جلد تم است و در فهرست تم‌ها و صفحه تم دیده می‌شود."
          />
          {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد.")}</p> : null}
        </form>
      </AdminSheet>
    </section>
  );
}
