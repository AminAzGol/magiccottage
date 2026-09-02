"use client";

import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MEDIA_KIND_LABELS, type MediaKind } from "@magic-cottage/shared";
import { UploadPreview } from "./UploadPreview";
import { AdminMediaLibrarySheet, AdminMediaThumb } from "./AdminMediaLibrarySheet";
import { useMediaUploads } from "../../lib/use-media-uploads";
import type { MediaItem } from "../../lib/media";

export function ListingMediaField({
  value,
  onChange,
  max,
  label = "رسانه",
  hint = "ترتیب تصویرها و ویدیوها همان ترتیبی است که مشتری می‌بیند.",
  kind = "all",
  compact = false,
}: {
  value: MediaItem[];
  onChange: (items: MediaItem[]) => void;
  max?: number;
  label?: string;
  hint?: string;
  kind?: "all" | MediaKind;
  compact?: boolean;
}) {
  const client = useQueryClient();
  const [pickerOpen, setPickerOpen] = useState(false);
  const selectedIds = useMemo(() => new Set(value.map((item) => item.id)), [value]);
  const valueRef = useRef(value);
  valueRef.current = value;
  const { pending, start, cancel } = useMediaUploads((media) => {
    client.invalidateQueries({ queryKey: ["admin", "media"] });
    if (kind !== "all" && media.kind !== kind) return;
    if (valueRef.current.some((item) => item.id === media.id)) return;
    onChange(max === 1 ? [media] : [...valueRef.current, media]);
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
    onChange(max === 1 ? [item] : [...value, item]);
  }

  const accept = kind === "IMAGE" ? "image/*" : "image/*,video/mp4,video/webm,video/quicktime";

  return (
    <div className={compact ? "admin-image-field" : "admin-kind-block form-row--wide"}>
      <span className="admin-field">{label}</span>
      {hint ? <p className="field-hint">{hint}</p> : null}
      {value.length || pending.length ? (
        <ol className="admin-media-order">
          {value.map((item, index) => (
            <li key={item.id} className="admin-media-order-item">
              <div className="admin-photo">
                <AdminMediaThumb item={item} />
                {compact ? null : <span className="admin-media-kind">{MEDIA_KIND_LABELS[item.kind]}</span>}
              </div>
              <div className="admin-inline-actions">
                {max === 1 ? null : (
                  <>
                    <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>
                      بالا
                    </button>
                    <button type="button" disabled={index === value.length - 1} onClick={() => move(index, 1)}>
                      پایین
                    </button>
                  </>
                )}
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
        <p className="field-hint">{compact ? "تصویری انتخاب نشده." : "هنوز پرونده‌ای به این فهرست وصل نیست."}</p>
      )}
      <div className="admin-inline-actions">
        <button type="button" className="admin-ghost" onClick={() => setPickerOpen(true)}>
          انتخاب از کتابخانه
        </button>
        <label className="admin-file">
          بارگذاری تازه
          <input
            type="file"
            accept={accept}
            multiple={max !== 1}
            onChange={(event) => {
              start(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
      </div>
      <AdminMediaLibrarySheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedIds={selectedIds}
        onPick={toggle}
        kind={kind}
        title={kind === "IMAGE" ? "کتابخانه تصویر" : "کتابخانه رسانه"}
      />
    </div>
  );
}
