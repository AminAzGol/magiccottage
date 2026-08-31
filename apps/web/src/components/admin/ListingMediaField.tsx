"use client";

import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MEDIA_KIND_LABELS, type MediaKind } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { ShopImage } from "../ShopImage";
import { AdminSheet } from "./AdminSheet";
import { UploadPreview } from "./UploadPreview";
import { useMediaUploads } from "../../lib/use-media-uploads";
import type { LibraryMedia, MediaItem } from "../../lib/media";

function Thumb({ item }: { item: MediaItem }) {
  if (item.kind === "VIDEO") {
    return <video src={item.url} muted playsInline preload="metadata" />;
  }
  return <ShopImage src={item.url} alt={item.alt || ""} sizes="160px" />;
}

export function ListingMediaField({
  value,
  onChange,
}: {
  value: MediaItem[];
  onChange: (items: MediaItem[]) => void;
}) {
  const client = useQueryClient();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [kindFilter, setKindFilter] = useState<"all" | MediaKind>("all");
  const [query, setQuery] = useState("");
  const library = useQuery({
    queryKey: ["admin", "media"],
    queryFn: () => api<LibraryMedia[]>("/admin/media"),
    enabled: pickerOpen,
  });

  const selectedIds = useMemo(() => new Set(value.map((item) => item.id)), [value]);
  const valueRef = useRef(value);
  valueRef.current = value;
  const { pending, start, cancel } = useMediaUploads((media) => {
    client.invalidateQueries({ queryKey: ["admin", "media"] });
    if (valueRef.current.some((item) => item.id === media.id)) return;
    onChange([...valueRef.current, media]);
  });
  const filtered = (library.data ?? []).filter((item) => {
    if (kindFilter !== "all" && item.kind !== kindFilter) return false;
    return matchesQuery(query, item.alt, item.url);
  });

  function move(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= value.length) return;
    const copy = [...value];
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    onChange(copy);
  }

  function toggle(item: MediaItem) {
    if (selectedIds.has(item.id)) {
      onChange(value.filter((row) => row.id !== item.id));
      return;
    }
    onChange([...value, item]);
  }

  return (
    <div className="admin-kind-block form-row--wide">
      <span className="admin-field">رسانه</span>
      <p className="field-hint">ترتیب تصویرها و ویدیوها همان ترتیبی است که مشتری می‌بیند.</p>
      {value.length || pending.length ? (
        <ol className="admin-media-order">
          {value.map((item, index) => (
            <li key={item.id} className="admin-media-order-item">
              <div className="admin-photo">
                <Thumb item={item} />
                <span className="admin-media-kind">{MEDIA_KIND_LABELS[item.kind]}</span>
              </div>
              <div className="admin-inline-actions">
                <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>
                  بالا
                </button>
                <button type="button" disabled={index === value.length - 1} onClick={() => move(index, 1)}>
                  پایین
                </button>
                <button type="button" className="is-danger" onClick={() => onChange(value.filter((row) => row.id !== item.id))}>
                  برداشتن
                </button>
              </div>
            </li>
          ))}
          {pending.map((upload) => (
            <li key={upload.id} className="admin-media-order-item">
              <UploadPreview upload={upload} onCancel={() => cancel(upload.id)} />
              <p className="field-hint">{upload.file.name}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="field-hint">هنوز پرونده‌ای به این فهرست وصل نیست.</p>
      )}
      <div className="admin-inline-actions">
        <button type="button" className="admin-ghost" onClick={() => setPickerOpen(true)}>
          انتخاب از کتابخانه
        </button>
        <label className="admin-file">
          بارگذاری تازه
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
      </div>
      <AdminSheet nested open={pickerOpen} title="کتابخانه رسانه" onClose={() => setPickerOpen(false)}>
        <div className="admin-media-picker">
          <label className="admin-search">
            <span className="sr-only">جستجو</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی پرونده" />
          </label>
          <div className="admin-filters">
            <select value={kindFilter} onChange={(event) => setKindFilter(event.target.value as "all" | MediaKind)}>
              <option value="all">همه</option>
              <option value="IMAGE">تصویر</option>
              <option value="VIDEO">ویدیو</option>
            </select>
          </div>
          <div className="admin-media-grid">
            {filtered.map((item) => {
              const on = selectedIds.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`admin-media-tile${on ? " is-on" : ""}`}
                  onClick={() => toggle(item)}
                >
                  <span className="admin-photo">
                    <Thumb item={item} />
                  </span>
                  <span>{MEDIA_KIND_LABELS[item.kind]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </AdminSheet>
    </div>
  );
}
