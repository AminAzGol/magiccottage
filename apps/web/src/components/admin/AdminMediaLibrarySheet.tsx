"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MEDIA_KIND_LABELS, formatNumberFa, type MediaKind } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { ShopImage } from "../ShopImage";
import { VideoPoster } from "../MediaGallery";
import { CheckIcon } from "../Icons";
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
  selected,
  selectedIds,
  onPick,
  kind = "all",
  title = "کتابخانه رسانه",
}: {
  open: boolean;
  onClose: () => void;
  selected?: MediaItem[];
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
  const pickedIds = useMemo(() => selectedIds ?? new Set((selected ?? []).map((item) => item.id)), [selected, selectedIds]);
  const picked = selected?.length
    ? selected
    : [...pickedIds]
        .map((id) => (library.data ?? []).find((item) => item.id === id))
        .filter((item): item is LibraryMedia => Boolean(item));

  const filtered = (library.data ?? []).filter((item) => {
    const allowed = kind === "all" ? kindFilter : kind;
    if (allowed !== "all" && item.kind !== allowed) return false;
    return matchesQuery(query, item.alt, item.url);
  });
  const selectedCount = pickedIds.size;
  const showPicks = selected != null || selectedIds != null;

  return (
    <AdminSheet
      nested
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <div className="admin-media-picker-foot">
          <p>
            {showPicks
              ? selectedCount
                ? `${formatNumberFa(selectedCount)} پرونده انتخاب شده`
                : "روی تصویر بزنید تا انتخاب شود"
              : "روی تصویر بزنید تا درج شود"}
          </p>
          <button type="button" className="wax-seal wax-seal--sm" onClick={onClose}>
            تمام
          </button>
        </div>
      }
    >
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
        {showPicks ? (
          <div className="admin-media-picked-bar">
            {picked.length ? (
              <ol>
                {picked.map((item, index) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => onPick(item)} aria-label={`برداشتن ${item.alt || MEDIA_KIND_LABELS[item.kind]}`}>
                      <AdminMediaThumb item={item} />
                      {index === 0 ? <span>جلد</span> : <span>{formatNumberFa(index + 1)}</span>}
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="field-hint">هنوز تصویری انتخاب نشده.</p>
            )}
          </div>
        ) : null}
        <div className="admin-media-grid">
          {filtered.map((item) => {
            const on = pickedIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={`admin-media-tile${on ? " is-on" : ""}`}
                aria-pressed={showPicks ? on : undefined}
                onClick={() => onPick(item)}
              >
                <span className="admin-photo">
                  <AdminMediaThumb item={item} />
                </span>
                {on ? (
                  <span className="admin-media-picked-mark">
                    <CheckIcon />
                    انتخاب‌شده
                  </span>
                ) : null}
                <span>{MEDIA_KIND_LABELS[item.kind]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </AdminSheet>
  );
}
