"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatToman } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import type { ShippingMethod } from "../../lib/types";

export function AdminShippingPage() {
  const client = useQueryClient();
  const [form, setForm] = useState({ name: "", priceToman: 0, estimatedDays: 3, isActive: true });
  const list = useQuery({ queryKey: ["admin", "shipping"], queryFn: () => api<ShippingMethod[]>("/admin/shipping") });
  const save = useMutation({
    mutationFn: () =>
      api("/admin/shipping", {
        method: "POST",
        body: JSON.stringify({ ...form, priceToman: Number(form.priceToman), estimatedDays: Number(form.estimatedDays) }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "shipping"] });
      setForm({ name: "", priceToman: 0, estimatedDays: 3, isActive: true });
    },
  });
  return (
    <section className="form-panel panel">
      <h1>روش‌های ارسال</h1>
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <label className="form-row">نام<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="form-row">قیمت<input type="number" value={form.priceToman} onChange={(e) => setForm({ ...form, priceToman: Number(e.target.value) })} /></label>
        <label className="form-row">روز<input type="number" value={form.estimatedDays} onChange={(e) => setForm({ ...form, estimatedDays: Number(e.target.value) })} /></label>
        <button className="wax-seal" type="submit">افزودن</button>
      </form>
      <ul>
        {(list.data ?? []).map((item) => (
          <li key={item.id}>
            {item.name} — {formatToman(item.priceToman)}
            <button type="button" onClick={() => api(`/admin/shipping/${item.id}`, { method: "DELETE" }).then(() => client.invalidateQueries({ queryKey: ["admin", "shipping"] }))}>حذف</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
