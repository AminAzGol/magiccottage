"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MEDIA_KIND_LABELS, type MediaKind } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { ShopImage } from "../ShopImage";
import { VideoPoster } from "../MediaGallery";
import { AdminSheet } from "./AdminSheet";
import type { LibraryMedia, MediaItem } from "../../lib/media";

export function AdminMediaThumb({ item }: { item: MediaItem }) {
  if (item.kind === "VIDEO") {
    return <VideoPoster item={item} />;
  }
  return <ShopImage src={item.url} alt={item.alt || ""} sizes="160px" />;
}

export function AdminMediaLibrarySheet({
  open,
  onClose,
  selectedIds,
  onPick,
  kind = "all",
  title = "کتابخانه رسانه",
}: {
  open: boolean;
  onClose: () => void;
  selectedIds?: Set<string>;
  onPick: (item: MediaItem) => void;
  kind?: "all" | MediaKind;
  title?: string;
}) {
  const [kindFilter, setKindFilter] = useState<"all" | MediaKind>(kind);
  const [query, setQuery] = useState("");
  const library = useQuery({
    queryKey: ["admin", "media"],
    queryFn: () => api<LibraryMedia[]>("/admin/media"),
    enabled: open,
  });

  const filtered = (library.data ?? []).filter((item) => {
    const allowed = kind === "all" ? kindFilter : kind;
    if (allowed !== "all" && item.kind !== allowed) return false;
    return matchesQuery(query, item.alt, item.url);
  });

  return (
    <AdminSheet nested open={open} title={title} onClose={onClose}>
      <div className="admin-media-picker">
        <label className="admin-search">
          <span className="sr-only">جستجو</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی پرونده" />
        </label>
        {kind === "all" ? (
          <div className="admin-filters">
            <select value={kindFilter} onChange={(event) => setKindFilter(event.target.value as "all" | MediaKind)}>
              <option value="all">همه</option>
              <option value="IMAGE">تصویر</option>
              <option value="VIDEO">ویدیو</option>
            </select>
          </div>
        ) : null}
        <div className="admin-media-grid">
          {filtered.map((item) => {
            const on = selectedIds?.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={`admin-media-tile${on ? " is-on" : ""}`}
                onClick={() => onPick(item)}
              >
                <span className="admin-photo">
                  <AdminMediaThumb item={item} />
                </span>
                <span>{MEDIA_KIND_LABELS[item.kind]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </AdminSheet>
  );
}
