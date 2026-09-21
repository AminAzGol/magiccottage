"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MEDIA_KIND_LABELS, type MediaKind } from "@magic-cottage/shared";
import { UploadPreview } from "./UploadPreview";
import { AdminMediaLibrarySheet, AdminMediaThumb } from "./AdminMediaLibrarySheet";
import { MediaLightbox } from "../MediaGallery";
import { useMediaUploads } from "../../lib/use-media-uploads";
import type { MediaItem } from "../../lib/media";

export function ListingMediaField({
  value,
  onChange,
  max,
  label = "رسانه",
  hint,
  kind = "all",
  compact = false,
  splitCover = false,
  renderSplit,
}: {
  value: MediaItem[];
  onChange: (items: MediaItem[]) => void;
  max?: number;
  label?: string;
  hint?: string;
  kind?: "all" | MediaKind;
  compact?: boolean;
  splitCover?: boolean;
  renderSplit?: (parts: { cover: ReactNode; gallery: ReactNode }) => ReactNode;
}) {
  const client = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const dragFrom = useRef<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [canDrag, setCanDrag] = useState(false);
  const selectedIds = useMemo(() => new Set(value.map((item) => item.id)), [value]);
  const valueRef = useRef(value);
  valueRef.current = value;
  const { pending, start, cancel } = useMediaUploads((media) => {
    client.invalidateQueries({ queryKey: ["admin", "media"] });
    if (kind !== "all" && media.kind !== kind) return;
    const current = valueRef.current;
    if (current.some((item) => item.id === media.id)) return;
    onChange(max === 1 ? [media] : [...current, media]);
  });

  useEffect(() => {
    const media = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setCanDrag(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const canAdd = max == null || value.length < max || max === 1;
  const cover = value[0];
  const canReorder = max !== 1 && value.length > 1;
  const defaultHint = compact
    ? undefined
    : splitCover
      ? "این تصویر جلد کالاست و در فهرست و صفحه کالا دیده می‌شود."
      : "اولین پرونده جلد کالاست. با ↑ و ↓ همان ترتیبی می‌شود که مشتری می‌بیند.";
  const galleryHint = splitCover ? "با ↑ و ↓ همان ترتیبی می‌شود که مشتری می‌بیند." : undefined;
  const resolvedHint = hint === undefined ? defaultHint : hint;
  const accept = kind === "IMAGE" ? "image/*" : "image/*,video/mp4,video/webm,video/quicktime";

  function takeFiles(files: FileList | File[] | null) {
    if (!files?.length) return;
    const allowed = Array.from(files).filter((file) => {
      if (kind === "IMAGE") return file.type.startsWith("image/");
      return file.type.startsWith("image/") || file.type.startsWith("video/");
    });
    if (!allowed.length) return;
    if (max === 1) {
      start(allowed.slice(0, 1));
      return;
    }
    const room = max == null ? allowed.length : Math.max(0, max - valueRef.current.length);
    if (!room) return;
    start(allowed.slice(0, room));
  }

  function move(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= value.length) return;
    const copy = [...value];
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    onChange(copy);
  }

  function moveTo(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || from >= value.length || to >= value.length) return;
    const copy = [...value];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    onChange(copy);
  }

  function makeCover(index: number) {
    if (index <= 0) return;
    moveTo(index, 0);
  }

  function toggle(item: MediaItem) {
    if (selectedIds.has(item.id)) {
      onChange(value.filter((row) => row.id !== item.id));
      return;
    }
    onChange(max === 1 ? [item] : [...value, item]);
  }

  function onDragFiles(event: DragEvent) {
    if (![...event.dataTransfer.types].includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDropActive(true);
  }

  function onDropFiles(event: DragEvent) {
    event.preventDefault();
    setDropActive(false);
    const from = event.dataTransfer.getData("text/plain");
    if (from !== "") {
      makeCover(Number(from));
      return;
    }
    takeFiles(event.dataTransfer.files);
  }

  function actionBar() {
    return (
      <div className="admin-media-actions">
        <button type="button" onClick={() => setPickerOpen(true)}>
          از کتابخانه
        </button>
        {canAdd ? (
          <button type="button" onClick={() => fileRef.current?.click()}>
            بارگذاری
          </button>
        ) : null}
      </div>
    );
  }

  const thumbs =
    value.length || pending.length ? (
      <ol className="admin-media-thumbs">
        {value.map((item, index) => (
          <li
            key={item.id}
            className={`admin-media-item${index === 0 ? " is-cover" : ""}${dragging === index ? " is-dragging" : ""}`}
            onDragOver={(event) => {
              if (!canReorder || !canDrag) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
            }}
            onDrop={(event) => {
              event.preventDefault();
              const from = dragFrom.current;
              dragFrom.current = null;
              setDragging(null);
              if (from == null) {
                takeFiles(event.dataTransfer.files);
                return;
              }
              moveTo(from, index);
            }}
          >
            <div
              className="admin-media-thumb"
              role="button"
              draggable={canDrag && canReorder}
              tabIndex={0}
              aria-label={`${index === 0 ? "جلد، " : ""}${MEDIA_KIND_LABELS[item.kind]}`}
              onClick={() => setLightbox(index)}
              onDragStart={(event) => {
                if (!canDrag) return;
                dragFrom.current = index;
                setDragging(index);
                event.dataTransfer.setData("text/plain", String(index));
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => {
                dragFrom.current = null;
                setDragging(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp" || event.key === "ArrowRight") {
                  event.preventDefault();
                  move(index, -1);
                } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
                  event.preventDefault();
                  move(index, 1);
                } else if (event.key === "Home") {
                  event.preventDefault();
                  makeCover(index);
                } else if (event.key === "Delete" || event.key === "Backspace") {
                  event.preventDefault();
                  onChange(value.filter((row) => row.id !== item.id));
                }
              }}
            >
              <AdminMediaThumb item={item} />
              {index === 0 && max !== 1 ? <span className="admin-media-cover-badge">جلد</span> : null}
              {compact && max === 1 ? null : <span className="admin-media-kind">{MEDIA_KIND_LABELS[item.kind]}</span>}
            </div>
            <div className="admin-media-item-tools">
              {canReorder ? (
                <>
                  <button type="button" className="is-move" disabled={index === 0} onClick={() => move(index, -1)} aria-label="بالا">
                    ↑
                  </button>
                  <button
                    type="button"
                    className="is-move"
                    disabled={index === value.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label="پایین"
                  >
                    ↓
                  </button>
                </>
              ) : null}
              {index === 0 ? null : (
                <button type="button" onClick={() => makeCover(index)}>
                  جلد کن
                </button>
              )}
              <button
                type="button"
                className="is-danger"
                onClick={() => onChange(value.filter((row) => row.id !== item.id))}
              >
                برداشتن
              </button>
            </div>
          </li>
        ))}
        {pending.map((upload) => (
          <li key={upload.id} className="admin-media-item is-upload">
            <UploadPreview upload={upload} onCancel={() => cancel(upload.id)} />
          </li>
        ))}
      </ol>
    ) : compact ? (
      <p className="field-hint">تصویری انتخاب نشده.</p>
    ) : null;

  const stage = compact ? null : (
    <div
      className={`admin-media-stage${cover ? "" : " is-empty"}${dropActive ? " is-drop" : ""}`}
      onDragEnter={onDragFiles}
      onDragOver={onDragFiles}
      onDragLeave={() => setDropActive(false)}
      onDrop={onDropFiles}
    >
      {cover ? (
        <button
          type="button"
          className="admin-media-cover"
          onClick={() => setLightbox(0)}
          aria-label={cover.kind === "VIDEO" ? "پخش جلد" : "نمایش جلد در اندازه کامل"}
        >
          <AdminMediaThumb item={cover} />
          <span className="admin-media-cover-badge">جلد</span>
          <span className="admin-media-kind">{MEDIA_KIND_LABELS[cover.kind]}</span>
        </button>
      ) : (
        <div className="admin-media-empty">
          <p>بارگذاری کنید یا از کتابخانه برگزینید</p>
          {actionBar()}
        </div>
      )}
    </div>
  );

  const hidden = (
    <>
      <input
        ref={fileRef}
        className="admin-hidden-file"
        type="file"
        accept={accept}
        multiple={max !== 1}
        tabIndex={-1}
        onChange={(event) => {
          takeFiles(event.target.files);
          event.target.value = "";
        }}
      />
      <AdminMediaLibrarySheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selected={value}
        selectedIds={selectedIds}
        onPick={toggle}
        kind={kind}
        title={kind === "IMAGE" ? "کتابخانه تصویر" : "کتابخانه رسانه"}
      />
      {lightbox !== null && value[lightbox] ? (
        <MediaLightbox items={value} index={lightbox} alt="" onClose={() => setLightbox(null)} onIndex={setLightbox} />
      ) : null}
    </>
  );

  if (splitCover) {
    const cover = (
      <div className="panel admin-product-card admin-product-card--narrow admin-product-seq-1">
        <h2 className="admin-section-title">جلد</h2>
        {resolvedHint ? <p className="field-hint">{resolvedHint}</p> : null}
        {stage}
      </div>
    );
    const gallery = (
      <div className="panel admin-product-card admin-product-card--wide admin-product-seq-2">
        <h2 className="admin-section-title">رسانه کالا</h2>
        <div className="admin-media-rail">
          {galleryHint ? <p className="field-hint">{galleryHint}</p> : null}
          {thumbs}
          {actionBar()}
        </div>
        {hidden}
      </div>
    );
    if (renderSplit) return renderSplit({ cover, gallery });
    return (
      <>
        {cover}
        {gallery}
      </>
    );
  }

  return (
    <div className={compact ? "admin-image-field" : "admin-media-gallery admin-kind-block form-row--wide"}>
      {label ? <span className="admin-field">{label}</span> : null}
      {compact && resolvedHint ? <p className="field-hint">{resolvedHint}</p> : null}
      {compact ? (
        <>
          {thumbs}
          {actionBar()}
        </>
      ) : cover ? (
        <div className="admin-media-layout">
          {stage}
          <div className="admin-media-rail">
            {resolvedHint ? <p className="field-hint">{resolvedHint}</p> : null}
            {thumbs}
            {actionBar()}
          </div>
        </div>
      ) : (
        <>
          {resolvedHint ? <p className="field-hint">{resolvedHint}</p> : null}
          {stage}
        </>
      )}
      {hidden}
    </div>
  );
}
