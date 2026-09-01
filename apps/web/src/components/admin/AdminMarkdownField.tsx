"use client";

import { useRef, useState } from "react";
import { markdownMediaEmbed } from "@magic-cottage/shared";
import { AdminMediaLibrarySheet } from "./AdminMediaLibrarySheet";
import type { MediaItem } from "../../lib/media";

export function AdminMarkdownField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  function insert(item: MediaItem) {
    const snippet = markdownMediaEmbed(item.id, item.alt || "");
    const el = area.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = `${value.slice(0, start)}${snippet}${value.slice(end)}`;
    onChange(next);
    setPickerOpen(false);
    requestAnimationFrame(() => {
      const caret = start + snippet.length;
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className="admin-field form-row--wide">
      <span>{label}</span>
      {hint ? <span className="field-hint">{hint}</span> : null}
      <textarea
        ref={area}
        className="admin-md"
        rows={10}
        value={value}
        dir="auto"
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="admin-inline-actions">
        <button type="button" className="admin-ghost" onClick={() => setPickerOpen(true)}>
          درج تصویر از کتابخانه
        </button>
      </span>
      <AdminMediaLibrarySheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        kind="IMAGE"
        title="درج تصویر"
        onPick={insert}
      />
    </div>
  );
}
