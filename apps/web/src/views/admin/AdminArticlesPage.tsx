"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatJalali } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminCoverPhoto } from "../../components/admin/AdminCoverPhoto";
import type { MediaItem } from "../../lib/media";

type AdminArticleCard = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  isPublished: boolean;
  isAbout?: boolean;
  publishedAt: string | null;
  sortOrder: number;
  media?: MediaItem[];
  imageUrl?: string | null;
  sectionCount: number;
  relatedCount: number;
};

export function AdminArticlesPage() {
  const client = useQueryClient();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const list = useQuery({
    queryKey: ["admin", "articles"],
    queryFn: () => api<AdminArticleCard[]>("/admin/articles"),
  });

  const filtered = (list.data ?? []).filter((item) => {
    if (statusFilter === "published" && !item.isPublished) return false;
    if (statusFilter === "draft" && item.isPublished) return false;
    return matchesQuery(query, item.title, item.slug, item.excerpt);
  });

  return (
    <section className="admin-page">
      <AdminListBar
        title="مقالات"
        query={query}
        onQuery={setQuery}
        searchPlaceholder="عنوان یا slug"
        addLabel="مقاله تازه"
        onAdd={() => router.push("/admin/articles/new")}
      >
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">همه وضعیت‌ها</option>
          <option value="published">منتشر شده</option>
          <option value="draft">پیش‌نویس</option>
        </select>
      </AdminListBar>
      {filtered.length === 0 ? <p className="admin-empty panel">مقاله‌ای پیدا نشد.</p> : null}
      <div className="admin-cards">
        {filtered.map((item) => (
          <article key={item.id} className="admin-card panel">
            <AdminCoverPhoto listing={item} name={item.title} />
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h2 className="admin-card-title">{item.title}</h2>
                <span className={`admin-badge${item.isPublished ? " is-on" : " is-off"}`}>
                  {item.isPublished ? "منتشر شده" : "پیش‌نویس"}
                </span>
                {item.isAbout ? <span className="admin-badge is-on">درباره ما</span> : null}
              </div>
              <div className="admin-card-meta">
                <span className="admin-badge" dir="auto">{item.slug}</span>
                <span className="admin-badge">{item.sectionCount} بخش</span>
                {item.relatedCount ? <span className="admin-badge">{item.relatedCount} کالا</span> : null}
              </div>
              {item.publishedAt ? <p className="admin-card-row">{formatJalali(item.publishedAt)}</p> : null}
              <div className="admin-card-actions">
                <Link href={`/admin/articles/${item.id}`} className="admin-ghost">
                  ویرایش
                </Link>
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => {
                    if (!confirm("این مقاله حذف شود؟")) return;
                    api(`/admin/articles/${item.id}`, { method: "DELETE" }).then(() =>
                      client.invalidateQueries({ queryKey: ["admin", "articles"] }),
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
