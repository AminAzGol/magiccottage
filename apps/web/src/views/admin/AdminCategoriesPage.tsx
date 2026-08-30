"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import type { Category } from "../../lib/types";

export function AdminCategoriesPage() {
  const client = useQueryClient();
  const [form, setForm] = useState({ slug: "", name: "", description: "", sortOrder: 0 });
  const list = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });
  const save = useMutation({
    mutationFn: () => api("/admin/categories", { method: "POST", body: JSON.stringify({ ...form, sortOrder: Number(form.sortOrder) }) }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "categories"] });
      setForm({ slug: "", name: "", description: "", sortOrder: 0 });
    },
  });
  return (
    <section className="form-panel panel">
      <h1>دسته‌ها</h1>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <label className="form-row">نام<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="form-row">slug<input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} dir="ltr" /></label>
        <label className="form-row">شرح<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <button className="wax-seal" type="submit">افزودن</button>
      </form>
      <ul>
        {(list.data ?? []).map((c) => (
          <li key={c.id}>
            {c.name} ({c.slug})
            <button type="button" onClick={() => api(`/admin/categories/${c.id}`, { method: "DELETE" }).then(() => client.invalidateQueries({ queryKey: ["admin", "categories"] }))}>حذف</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
