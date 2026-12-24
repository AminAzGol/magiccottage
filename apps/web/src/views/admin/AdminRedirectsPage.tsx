"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, formatApiError } from "../../lib/api";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";

type RedirectRow = {
  id: string;
  sourcePath: string;
  targetPath: string;
  statusCode: number;
  isActive: boolean;
  note: string | null;
};

const empty = { sourcePath: "", targetPath: "", statusCode: 301, isActive: false, note: "" };

export function AdminRedirectsPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const list = useQuery({ queryKey: ["admin", "redirects"], queryFn: () => api<RedirectRow[]>("/admin/redirects") });
  const filtered = (list.data ?? []).filter((row) => `${row.sourcePath} ${row.targetPath}`.includes(query));

  const save = useMutation({
    mutationFn: () =>
      api(editing ? `/admin/redirects/${editing}` : "/admin/redirects", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({ ...form, note: form.note || null }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "redirects"] });
      setSheetOpen(false);
      setEditing(null);
      setForm(empty);
    },
  });

  return (
    <section className="admin-page">
      <AdminListBar
        title="تغییرمسیرها"
        query={query}
        onQuery={setQuery}
        searchPlaceholder="مسیر"
        addLabel="تغییرمسیر تازه"
        onAdd={() => {
          setEditing(null);
          setForm(empty);
          setSheetOpen(true);
        }}
      />
      {filtered.length === 0 ? <p className="admin-empty panel">تغییرمسیری ثبت نشده است.</p> : null}
      <div className="admin-cards">
        {filtered.map((item) => (
          <article key={item.id} className="admin-card panel">
            <div className="admin-card-body">
              <p dir="auto">
                {item.sourcePath} → {item.targetPath}
              </p>
              <span className={`admin-badge${item.isActive ? " is-on" : " is-off"}`}>{item.isActive ? "فعال" : "خاموش"}</span>
              <div className="admin-card-actions">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(item.id);
                    setForm({
                      sourcePath: item.sourcePath,
                      targetPath: item.targetPath,
                      statusCode: item.statusCode,
                      isActive: item.isActive,
                      note: item.note ?? "",
                    });
                    setSheetOpen(true);
                  }}
                >
                  ویرایش
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      <AdminSheet
        open={sheetOpen}
        title={editing ? "ویرایش تغییرمسیر" : "تغییرمسیر تازه"}
        onClose={() => setSheetOpen(false)}
        footer={
          <button className="wax-seal" form="redirect-form" type="submit" disabled={save.isPending}>
            ذخیره
          </button>
        }
      >
        <form
          id="redirect-form"
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="form-row">
            مبدأ
            <input dir="ltr" value={form.sourcePath} onChange={(e) => setForm({ ...form, sourcePath: e.target.value })} />
          </label>
          <label className="form-row">
            مقصد
            <input dir="ltr" value={form.targetPath} onChange={(e) => setForm({ ...form, targetPath: e.target.value })} />
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> فعال
          </label>
          <label className="form-row form-row--wide">
            یادداشت
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
          {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد.")}</p> : null}
        </form>
      </AdminSheet>
    </section>
  );
}
