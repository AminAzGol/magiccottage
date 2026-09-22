"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { normalizeSlug } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import type { Tag } from "../../lib/types";

const empty = { slug: "", name: "" };

export function AdminTagsPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const list = useQuery({ queryKey: ["admin", "tags"], queryFn: () => api<Tag[]>("/admin/tags") });
  const filtered = (list.data ?? []).filter((tag) => matchesQuery(query, tag.name, tag.slug));

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm(empty);
  }

  const save = useMutation({
    mutationFn: () =>
      api(editing ? `/admin/tags/${editing}` : "/admin/tags", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(form),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "tags"] });
      closeSheet();
    },
  });

  return (
    <section className="admin-page">
      <AdminListBar
        title="برچسب‌ها"
        query={query}
        onQuery={setQuery}
        addLabel="برچسب تازه"
        onAdd={() => {
          setEditing(null);
          setForm(empty);
          setSheetOpen(true);
        }}
      />
      {filtered.length === 0 ? <p className="admin-empty panel">برچسبی پیدا نشد.</p> : null}
      <div className="admin-cards admin-cards--rows">
        {filtered.map((tag) => (
          <article key={tag.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-row">
              <h2 className="admin-card-title">{tag.name}</h2>
              <span className="admin-badge" dir="auto">{tag.slug}</span>
            </div>
            <div className="admin-card-actions">
              <button
                type="button"
                onClick={() => {
                  setEditing(tag.id);
                  setForm({ slug: tag.slug, name: tag.name });
                  setSheetOpen(true);
                }}
              >
                ویرایش
              </button>
              <button
                type="button"
                className="is-danger"
                onClick={() => {
                  if (!confirm("این برچسب حذف شود؟")) return;
                  api(`/admin/tags/${tag.id}`, { method: "DELETE" }).then(() =>
                    client.invalidateQueries({ queryKey: ["admin", "tags"] }),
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
        title={editing ? "ویرایش برچسب" : "برچسب تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={closeSheet}>انصراف</button>
            <button className="wax-seal" form="tag-form" type="submit" disabled={save.isPending}>
              {editing ? "ذخیره" : "افزودن"}
            </button>
          </>
        }
      >
        <form
          id="tag-form"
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
          {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد. دوباره تلاش کنید.")}</p> : null}
        </form>
      </AdminSheet>
    </section>
  );
}
