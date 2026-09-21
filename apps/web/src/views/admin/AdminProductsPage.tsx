"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PRODUCT_KIND_LABELS, PRODUCT_KINDS, formatToman, type ProductKind } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminCoverPhoto } from "../../components/admin/AdminCoverPhoto";
import { type MediaItem } from "../../lib/media";
import type { Category } from "../../lib/types";

type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  origin: string;
  kind: ProductKind;
  uniqueAvailable: boolean;
  isActive: boolean;
  priceToman: number;
  shelves: { id: string; name: string }[];
  collections: { id: string; name: string }[];
  media?: MediaItem[];
  images?: MediaItem[];
  skus: { stock: number }[];
  pieces: { isAvailable: boolean }[];
};

function stockLabel(product: AdminProduct) {
  if (product.kind === "UNIQUE") return product.uniqueAvailable ? "۱" : "۰";
  if (product.kind === "VARIANT") return String(product.pieces.filter((piece) => piece.isAvailable).length);
  return String(product.skus.reduce((sum, sku) => sum + sku.stock, 0));
}

export function AdminProductsPage() {
  const client = useQueryClient();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [shelfFilter, setShelfFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: () => api<AdminProduct[]>("/admin/products") });
  const shelves = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });

  const filtered = (products.data ?? []).filter((product) => {
    if (kindFilter !== "all" && product.kind !== kindFilter) return false;
    if (shelfFilter !== "all" && !product.shelves.some((shelf) => shelf.id === shelfFilter)) return false;
    if (statusFilter === "active" && !product.isActive) return false;
    if (statusFilter === "inactive" && product.isActive) return false;
    return matchesQuery(
      query,
      product.name,
      product.slug,
      product.origin,
      ...product.shelves.map((shelf) => shelf.name),
      ...product.collections.map((collection) => collection.name),
    );
  });

  return (
    <section className="admin-page">
      <AdminListBar
        title="کالاها"
        query={query}
        onQuery={setQuery}
        searchPlaceholder="نام، خاستگاه یا قفسه"
        addLabel="کالای تازه"
        onAdd={() => router.push("/admin/products/new")}
      >
        <select value={kindFilter} onChange={(event) => setKindFilter(event.target.value)}>
          <option value="all">همه نوع‌ها</option>
          {PRODUCT_KINDS.map((kind) => (
            <option key={kind} value={kind}>{PRODUCT_KIND_LABELS[kind]}</option>
          ))}
        </select>
        <select value={shelfFilter} onChange={(event) => setShelfFilter(event.target.value)}>
          <option value="all">همه قفسه‌ها</option>
          {(shelves.data ?? []).map((shelf) => (
            <option key={shelf.id} value={shelf.id}>{shelf.name}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">همه وضعیت‌ها</option>
          <option value="active">فعال</option>
          <option value="inactive">غیرفعال</option>
        </select>
      </AdminListBar>

      {filtered.length === 0 ? <p className="admin-empty panel">کالایی پیدا نشد.</p> : null}
      <div className="admin-cards">
        {filtered.map((product) => (
          <article key={product.id} className="admin-card panel">
            <AdminCoverPhoto listing={product} name={product.name} />
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h2 className="admin-card-title">{product.name}</h2>
                <span className={`admin-badge${product.isActive ? " is-on" : " is-off"}`}>
                  {product.isActive ? "فعال" : "غیرفعال"}
                </span>
              </div>
              <div className="admin-card-meta">
                <span className="admin-badge">{PRODUCT_KIND_LABELS[product.kind]}</span>
                {product.shelves.map((shelf) => (
                  <span key={shelf.id} className="admin-badge">{shelf.name}</span>
                ))}
              </div>
              <div className="admin-card-row">
                <strong>{formatToman(product.priceToman)}</strong>
                <span>موجودی {stockLabel(product)}</span>
              </div>
              <div className="admin-card-actions">
                <Link href={`/admin/products/${product.id}`} className="admin-ghost">ویرایش</Link>
                <Link href={`/admin/products/new?from=${product.id}`} className="admin-ghost">تکثیر</Link>
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => {
                    if (!confirm("این کالا حذف شود؟")) return;
                    api(`/admin/products/${product.id}`, { method: "DELETE" }).then(() =>
                      client.invalidateQueries({ queryKey: ["admin", "products"] }),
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
    </section>
  );
}
