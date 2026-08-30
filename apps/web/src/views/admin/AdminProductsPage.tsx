"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatToman } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { ShopImage } from "../../components/ShopImage";
import type { Category, ProductCard, Tag } from "../../lib/types";

type AdminProduct = ProductCard & { isActive: boolean; categoryId: string };

const empty = {
  slug: "",
  name: "",
  collectionLine: "مجموعه افسون‌زده",
  subtitle: "کالا · معمولی",
  description: "",
  catalogNo: "",
  origin: "",
  property: "",
  weightGram: 100,
  priceToman: 100000,
  compareAtToman: null as number | null,
  stock: 0,
  isFeatured: false,
  isActive: true,
  categoryId: "",
  tagIds: [] as string[],
};

export function AdminProductsPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: () => api<AdminProduct[]>("/admin/products") });
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });
  const tags = useQuery({ queryKey: ["admin", "tags"], queryFn: () => api<Tag[]>("/admin/tags") });

  const save = useMutation({
    mutationFn: () =>
      api(editing ? `/admin/products/${editing}` : "/admin/products", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          ...form,
          compareAtToman: form.compareAtToman || null,
          weightGram: Number(form.weightGram),
          priceToman: Number(form.priceToman),
          stock: Number(form.stock),
        }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "products"] });
      setForm({ ...empty, categoryId: categories.data?.[0]?.id ?? "" });
      setEditing(null);
    },
  });

  async function upload(productId: string, file: File) {
    const data = new FormData();
    data.append("file", file);
    const uploaded = await api<{ url: string }>("/admin/uploads", { method: "POST", body: data });
    await api(`/admin/products/${productId}/images`, {
      method: "POST",
      body: JSON.stringify({ url: uploaded.url, alt: form.name }),
    });
    client.invalidateQueries({ queryKey: ["admin", "products"] });
  }

  return (
    <section className="form-panel panel">
      <h1>کالاها</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <label className="form-row">نام<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="form-row">slug<input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} dir="ltr" /></label>
        <label className="form-row">خط مجموعه<input value={form.collectionLine} onChange={(e) => setForm({ ...form, collectionLine: e.target.value })} /></label>
        <label className="form-row">زیرعنوان<input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} /></label>
        <label className="form-row">شرح<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <label className="form-row">کاتالوگ<input value={form.catalogNo} onChange={(e) => setForm({ ...form, catalogNo: e.target.value })} /></label>
        <label className="form-row">خاستگاه<input value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} /></label>
        <label className="form-row">خاصیت<input value={form.property} onChange={(e) => setForm({ ...form, property: e.target.value })} /></label>
        <label className="form-row">وزن<input type="number" value={form.weightGram} onChange={(e) => setForm({ ...form, weightGram: Number(e.target.value) })} /></label>
        <label className="form-row">قیمت<input type="number" value={form.priceToman} onChange={(e) => setForm({ ...form, priceToman: Number(e.target.value) })} /></label>
        <label className="form-row">موجودی<input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></label>
        <label className="form-row">
          دسته
          <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            <option value="">انتخاب</option>
            {(categories.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label className="form-row">
          <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} /> ویژه
        </label>
        <label className="form-row">
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> فعال
        </label>
        <button className="wax-seal" type="submit">{editing ? "ذخیره" : "افزودن"}</button>
      </form>
      <table className="admin-table">
        <thead>
          <tr>
            <th>تصویر</th>
            <th>نام</th>
            <th>قیمت</th>
            <th>موجودی</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {(products.data ?? []).map((product) => (
            <tr key={product.id}>
              <td>
                {product.images[0] ? (
                  <span className="thumb">
                    <ShopImage src={product.images[0].url} alt="" sizes="48px" />
                  </span>
                ) : null}
                <input type="file" onChange={(e) => e.target.files?.[0] && upload(product.id, e.target.files[0])} />
              </td>
              <td>{product.name}</td>
              <td>{formatToman(product.priceToman)}</td>
              <td>{product.stock}</td>
              <td>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(product.id);
                    setForm({
                      slug: product.slug,
                      name: product.name,
                      collectionLine: product.collectionLine,
                      subtitle: product.subtitle,
                      description: product.description,
                      catalogNo: product.catalogNo,
                      origin: product.origin,
                      property: product.property,
                      weightGram: product.weightGram,
                      priceToman: product.priceToman,
                      compareAtToman: product.compareAtToman,
                      stock: product.stock,
                      isFeatured: product.isFeatured,
                      isActive: product.isActive,
                      categoryId: product.category.id,
                      tagIds: product.tags.map((t) => t.id),
                    });
                  }}
                >
                  ویرایش
                </button>
                <button type="button" onClick={() => api(`/admin/products/${product.id}`, { method: "DELETE" }).then(() => client.invalidateQueries({ queryKey: ["admin", "products"] }))}>
                  حذف
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
