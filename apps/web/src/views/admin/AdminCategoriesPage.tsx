"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { normalizeSlug } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { ListingMediaField } from "../../components/admin/ListingMediaField";
import { AdminCoverPhoto } from "../../components/admin/AdminCoverPhoto";
import { type MediaItem } from "../../lib/media";
import type { Category } from "../../lib/types";

const empty = { slug: "", name: "", description: "", sortOrder: 0, media: [] as MediaItem[] };

export function AdminCategoriesPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const list = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });

  const filtered = (list.data ?? []).filter((item) => matchesQuery(query, item.name, item.slug, item.description));

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm(empty);
  }

  const save = useMutation({
    mutationFn: () =>
      api(editing ? `/admin/categories/${editing}` : "/admin/categories", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          slug: form.slug,
          name: form.name,
          description: form.description || undefined,
          sortOrder: Number(form.sortOrder),
          mediaIds: form.media.map((item) => item.id),
        }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "categories"] });
      closeSheet();
    },
  });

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
          setForm(empty);
          setSheetOpen(true);
        }}
      />
      {notice ? <p className="admin-error">{notice}</p> : null}
      {filtered.length === 0 ? <p className="admin-empty panel">قفسه‌ای پیدا نشد.</p> : null}
      <div className="admin-cards">
        {filtered.map((item) => (
          <article key={item.id} className="admin-card panel">
            <AdminCoverPhoto listing={item} name={item.name} />
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h2 className="admin-card-title">{item.name}</h2>
                <span className="admin-badge" dir="auto">{item.slug}</span>
              </div>
              {item.description ? <p className="admin-card-row">{item.description}</p> : null}
              <div className="admin-card-actions">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(item.id);
                    setForm({
                      slug: item.slug,
                      name: item.name,
                      description: item.description ?? "",
                      sortOrder: item.sortOrder,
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
        title={editing ? "ویرایش قفسه" : "قفسه تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={closeSheet}>انصراف</button>
            <button className="wax-seal" form="shelf-form" type="submit" disabled={save.isPending}>
              {editing ? "ذخیره" : "افزودن"}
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
          <label className="form-row form-row--wide">شرح<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <ListingMediaField value={form.media} onChange={(media) => setForm({ ...form, media })} />
          {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد. دوباره تلاش کنید.")}</p> : null}
        </form>
      </AdminSheet>
    </section>
  );
}
