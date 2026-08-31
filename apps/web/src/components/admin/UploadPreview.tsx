"use client";

import { MEDIA_KIND_LABELS } from "@magic-cottage/shared";
import type { PendingUpload } from "../../lib/use-media-uploads";

export function UploadPreview({
  upload,
  onCancel,
  caption,
}: {
  upload: PendingUpload;
  onCancel: () => void;
  caption?: string;
}) {
  const failed = upload.status === "error";
  const label = failed
    ? upload.error || "بارگذاری نشد"
    : upload.status === "processing"
      ? "در حال آماده‌سازی"
      : `${upload.progress}٪`;

  return (
    <div className="admin-upload">
      <div className={`admin-upload-preview${failed ? " is-error" : ""}${upload.status === "processing" ? " is-processing" : ""}`}>
        {upload.kind === "VIDEO" ? (
          <video src={upload.previewUrl} muted playsInline preload="metadata" />
        ) : (
          <img src={upload.previewUrl} alt="" />
        )}
        <span className="admin-media-kind">{MEDIA_KIND_LABELS[upload.kind]}</span>
        <div className="admin-upload-veil">
          <span className="admin-upload-label">{label}</span>
          {failed ? null : (
            <div
              className="admin-upload-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={upload.progress}
              aria-label="پیشرفت بارگذاری"
            >
              <span style={{ width: `${upload.progress}%` }} />
            </div>
          )}
        </div>
        <button type="button" className="admin-upload-cancel" onClick={onCancel}>
          {failed ? "بستن" : "لغو"}
        </button>
      </div>
      {caption ? <span className="admin-upload-caption">{caption}</span> : null}
    </div>
  );
}