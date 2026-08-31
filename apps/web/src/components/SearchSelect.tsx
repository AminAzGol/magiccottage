"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { toLatinDigits } from "@magic-cottage/shared";
import { ChevronIcon, SearchIcon } from "./Icons";

export type SearchSelectOption = { value: string; label: string };

function matches(haystack: string, needle: string) {
  const query = toLatinDigits(needle).trim().toLowerCase();
  if (!query) return true;
  return toLatinDigits(haystack).toLowerCase().includes(query);
}

export function SearchSelect({
  value,
  onChange,
  options,
  placeholder = "انتخاب کنید",
  emptyLabel,
  searchPlaceholder = "جستجو…",
  disabled = false,
  invalid = false,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SearchSelectOption[];
  placeholder?: string;
  emptyLabel?: string;
  searchPlaceholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
}) {
  const generatedId = useId();
  const listId = `${generatedId}-list`;
  const searchId = `${generatedId}-search`;
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo(() => {
    const extra = emptyLabel !== undefined ? [{ value: "", label: emptyLabel }] : [];
    return [...extra, ...options].filter((item) => matches(item.label, query) || matches(item.value, query));
  }, [emptyLabel, options, query]);

  const selected = options.find((item) => item.value === value);
  const display = selected?.label ?? (value === "" && emptyLabel ? emptyLabel : placeholder);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open]);

  function choose(next: string) {
    onChange(next);
    setOpen(false);
  }

  function onTriggerKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen(true);
    }
  }

  function onSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(items.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = items[activeIndex];
      if (item) choose(item.value);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(items.length - 1, 0));
    }
  }

  return (
    <div className={`select-field${open ? " is-open" : ""}`} ref={rootRef}>
      <button
        type="button"
        id={id}
        className="select-trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={invalid || undefined}
        onClick={() => setOpen((next) => !next)}
        onKeyDown={onTriggerKey}
      >
        <span className={selected || (value === "" && emptyLabel) ? undefined : "select-placeholder"}>{display}</span>
        <ChevronIcon className="select-chevron" />
      </button>
      {open ? (
        <div className="select-menu" role="presentation">
          <label className="select-search" htmlFor={searchId}>
            <SearchIcon />
            <span className="sr-only">{searchPlaceholder}</span>
            <input
              ref={searchRef}
              id={searchId}
              type="search"
              value={query}
              placeholder={searchPlaceholder}
              autoComplete="off"
              onChange={(event) => {
                setQuery(event.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onSearchKey}
            />
          </label>
          <ul id={listId} className="select-options" role="listbox" aria-label={placeholder}>
            {items.length ? (
              items.map((item, index) => {
                const isSelected = item.value === value;
                const isActive = index === activeIndex;
                return (
                  <li key={`${item.value}-${item.label}`} role="presentation">
                    <button
                      type="button"
                      role="option"
                      className={`select-option${isSelected ? " is-selected" : ""}${isActive ? " is-active" : ""}`}
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(item.value)}
                    >
                      {item.label}
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="select-empty">چیزی پیدا نشد</li>
            )}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
