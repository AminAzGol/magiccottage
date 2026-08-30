"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import type { Tag } from "../../lib/types";

export function AdminTagsPage() {
  const client = useQueryClient();
  const [form, setForm] = useState({ slug: "", name: "" });
  const list = useQuery({ queryKey: ["admin", "tags"], queryFn: () => api<Tag[]>("/admin/tags") });
  const save = useMutation({
    mutationFn: () => api("/admin/tags", { method: "POST", body: JSON.stringify(form) }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "tags"] });
      setForm({ slug: "", name: "" });
    },
  });
  return (
    <section className="form-panel panel">
      <h1>برچسب‌ها</h1>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <label className="form-row">نام<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="form-row">slug<input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} dir="ltr" /></label>
        <button className="wax-seal" type="submit">افزودن</button>
      </form>
      <ul>
        {(list.data ?? []).map((tag) => (
          <li key={tag.id}>
            {tag.name}
            <button type="button" onClick={() => api(`/admin/tags/${tag.id}`, { method: "DELETE" }).then(() => client.invalidateQueries({ queryKey: ["admin", "tags"] }))}>حذف</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
