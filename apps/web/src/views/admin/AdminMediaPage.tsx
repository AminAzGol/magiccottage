"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LISTING_TYPE_LABELS, MEDIA_KIND_LABELS, type MediaKind } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { ShopImage } from "../../components/ShopImage";
import { VideoPoster } from "../../components/MediaGallery";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { UploadPreview } from "../../components/admin/UploadPreview";
import { useMediaUploads } from "../../lib/use-media-uploads";
import type { LibraryMedia, MediaListing } from "../../lib/media";

function listingHref(listing: MediaListing) {
  if (listing.type === "product") return "/admin/products";
  if (listing.type === "collection") return "/admin/collections";
  if (listing.type === "article") return `/admin/articles/${listing.id}`;
  return "/admin/categories";
}

function listingLine(listing: MediaListing) {
  return `${LISTING_TYPE_LABELS[listing.type]}: ${listing.name}`;
}

export function AdminMediaPage() {
  const client = useQueryClient();
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | MediaKind>("all");
  const [selected, setSelected] = useState<LibraryMedia | null>(null);
  const [alt, setAlt] = useState("");
  const list = useQuery({ queryKey: ["admin", "media"], queryFn: () => api<LibraryMedia[]>("/admin/media") });

  const filtered = useMemo(
    () =>
      (list.data ?? []).filter((item) => {
        if (kindFilter !== "all" && item.kind !== kindFilter) return false;
        return matchesQuery(
          query,
          item.alt,
          item.url,
          ...item.listings.map((listing) => `${listing.name} ${listing.slug}`),
        );
      }),
    [kindFilter, list.data, query],
  );

  const { pending, start, cancel } = useMediaUploads(() => {
    client.invalidateQueries({ queryKey: ["admin", "media"] });
  });

  const saveAlt = useMutation({
    mutationFn: () => api(`/admin/media/${selected?.id}`, { method: "PATCH", body: JSON.stringify({ alt }) }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin", "media"] }),
  });

  async function remove(item: LibraryMedia) {
    const related = item.listings.length
      ? `\n\nاین پرونده به این فهرست‌ها وصل است:\n${item.listings.map(listingLine).join("\n")}`
      : "";
    if (!confirm(`این پرونده حذف شود؟${related}`)) return;
    await api(`/admin/media/${item.id}`, { method: "DELETE" });
    setSelected(null);
    client.invalidateQueries({ queryKey: ["admin", "media"] });
  }

  return (
    <section className="admin-page">
      <AdminListBar
        title="رسانه"
        query={query}
        onQuery={setQuery}
        searchPlaceholder="نام، نشانی یا فهرست"
      >
        <select value={kindFilter} onChange={(event) => setKindFilter(event.target.value as "all" | MediaKind)}>
          <option value="all">همه</option>
          <option value="IMAGE">تصویر</option>
          <option value="VIDEO">ویدیو</option>
        </select>
        <label className="admin-file">
          بارگذاری
          <input
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime"
            multiple
            onChange={(event) => {
              start(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
      </AdminListBar>
      {filtered.length === 0 && pending.length === 0 ? <p className="admin-empty panel">پرونده‌ای پیدا نشد.</p> : null}
      <div className="admin-media-grid">
        {pending.map((upload) => (
          <div key={upload.id} className="admin-media-tile panel is-upload">
            <UploadPreview upload={upload} onCancel={() => cancel(upload.id)} caption={upload.file.name} />
          </div>
        ))}
        {filtered.map((item) => (
          <button
            key={item.id}
            type="button"
            className="admin-media-tile panel"
            onClick={() => {
              setSelected(item);
              setAlt(item.alt);
            }}
          >
            <span className="admin-photo">
              {item.kind === "VIDEO" ? (
                <VideoPoster item={item} />
              ) : (
                <ShopImage src={item.url} alt={item.alt || ""} sizes="(max-width: 720px) 50vw, 240px" />
              )}
            </span>
            <span>
              {MEDIA_KIND_LABELS[item.kind]}
              {item.listings.length ? ` · ${item.listings.length} فهرست` : " · آزاد"}
            </span>
          </button>
        ))}
      </div>
      <AdminSheet
        open={Boolean(selected)}
        title={selected ? MEDIA_KIND_LABELS[selected.kind] : "رسانه"}
        onClose={() => setSelected(null)}
        footer={
          selected ? (
            <>
              <button type="button" className="wax-seal wax-seal--ghost" onClick={() => setSelected(null)}>
                بستن
              </button>
              <button type="button" className="wax-seal is-danger" onClick={() => selected && void remove(selected)}>
                حذف
              </button>
            </>
          ) : null
        }
      >
        {selected ? (
          <div className="admin-media-detail">
            <div className={`admin-cover-preview${selected.kind === "VIDEO" ? " admin-cover-preview--story" : " admin-cover-preview--tall"}`}>
              {selected.kind === "VIDEO" ? (
                <video src={selected.url} controls playsInline preload="metadata" />
              ) : (
                <ShopImage src={selected.url} alt={selected.alt || ""} sizes="640px" />
              )}
            </div>
            <label className="form-row form-row--wide">
              توضیح تصویر
              <input value={alt} onChange={(event) => setAlt(event.target.value)} />
            </label>
            <button
              type="button"
              className="admin-ghost"
              disabled={saveAlt.isPending}
              onClick={() => saveAlt.mutate()}
            >
              ذخیره توضیح
            </button>
            <h3 className="admin-section-title">فهرست‌های وصل‌شده</h3>
            {selected.listings.length === 0 ? (
              <p className="field-hint">این پرونده به هیچ کالا، مجموعه یا قفسه‌ای وصل نیست.</p>
            ) : (
              <ul className="admin-media-links">
                {selected.listings.map((listing) => (
                  <li key={`${listing.type}-${listing.id}`}>
                    <a href={listingHref(listing)}>{listingLine(listing)}</a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </AdminSheet>
    </section>
  );
}
