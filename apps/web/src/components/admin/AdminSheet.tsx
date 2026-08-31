"use client";

import { useEffect } from "react";
import { CloseIcon } from "../Icons";

export function AdminSheet({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="admin-sheet-root" role="dialog" aria-modal="true" aria-labelledby="admin-sheet-title">
      <button type="button" className="admin-sheet-backdrop" aria-label="بستن" onClick={onClose} />
      <div className="admin-sheet">
        <header className="admin-sheet-head">
          <h2 id="admin-sheet-title">{title}</h2>
          <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="بستن">
            <CloseIcon />
          </button>
        </header>
        <div className="admin-sheet-body">{children}</div>
        {footer ? <footer className="admin-sheet-foot">{footer}</footer> : null}
      </div>
    </div>
  );
}
