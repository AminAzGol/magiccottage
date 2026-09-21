"use client";

import { useEffect, useId } from "react";
import { CloseIcon } from "../Icons";

export function AdminSheet({
  open,
  title,
  onClose,
  children,
  footer,
  nested = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  nested?: boolean;
}) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (nested) event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, nested);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey, nested);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={`admin-sheet-root${nested ? " is-nested" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button type="button" className="admin-sheet-backdrop" aria-label="بستن" onClick={onClose} />
      <div className="admin-sheet">
        <header className="admin-sheet-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="admin-sheet-close" onClick={onClose}>
            <CloseIcon />
            بستن
          </button>
        </header>
        <div className="admin-sheet-body">{children}</div>
        {footer ? <footer className="admin-sheet-foot">{footer}</footer> : null}
      </div>
    </div>
  );
}
