"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { matchesQuery } from "../../lib/admin-search";
import { ChevronIcon, CloseIcon, SearchIcon } from "../Icons";

export type SearchPickOption = {
  value: string;
  label: string;
  keywords?: string;
};

export function AdminSearchPick({
  options,
  values,
  onChange,
  multiple = false,
  placeholder = "جستجو…",
  emptyLabel,
  disabled = false,
  disabledHint,
  requireQuery = false,
  allowCreate = false,
  wrapChips = false,
  showKeywords = false,
}: {
  options: SearchPickOption[];
  values: string[];
  onChange: (values: string[]) => void;
  multiple?: boolean;
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  disabledHint?: string;
  requireQuery?: boolean;
  allowCreate?: boolean;
  wrapChips?: boolean;
  showKeywords?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const selected: SearchPickOption[] = values.map(
    (id) => options.find((option) => option.value === id) ?? { value: id, label: id },
  );

  const results = useMemo(() => {
    const q = query.trim();
    if (requireQuery && !q) {
      const clear: SearchPickOption[] = emptyLabel && !multiple && values.length > 0 ? [{ value: "", label: emptyLabel }] : [];
      return { list: clear, more: false };
    }
    const pool = options.filter((option) => !values.includes(option.value));
    const filtered = pool.filter((option) => matchesQuery(query, option.label, option.keywords));
    const clear: SearchPickOption[] =
      emptyLabel && !multiple && values.length > 0 && matchesQuery(query, emptyLabel)
        ? [{ value: "", label: emptyLabel }]
        : [];
    const exact = options.some((option) => option.label === q || option.value === q);
    const create: SearchPickOption[] =
      allowCreate && q && !exact && !values.includes(q) ? [{ value: q, label: `افزودن «${q}»` }] : [];
    const list: SearchPickOption[] = [...create, ...clear, ...filtered];
    const limit = q ? 20 : 12;
    return { list: list.slice(0, limit), more: list.length > limit };
  }, [allowCreate, emptyLabel, multiple, options, query, requireQuery, values]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    const timer = window.setTimeout(() => document.addEventListener("pointerdown", onPointer), 0);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(value: string) {
    if (disabled) return;
    if (value === "") {
      onChange([]);
    } else if (multiple) {
      onChange([...values, value]);
    } else {
      onChange([value]);
    }
    setQuery("");
    if (!multiple) setOpen(false);
  }

  if (disabled) {
    return <p className="field-hint">{disabledHint ?? "ابتدا گزینهٔ لازم را انتخاب کنید."}</p>;
  }

  return (
    <div className="admin-pick" ref={rootRef}>
      <div className="admin-pick-control">
        <label className="admin-search">
          <SearchIcon />
          <span className="sr-only">{placeholder}</span>
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder={placeholder}
            autoComplete="off"
            aria-expanded={open}
            aria-haspopup="listbox"
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              const first = results.list[0];
              if (first) pick(first.value);
            }}
          />
          <ChevronIcon className={`admin-pick-caret${open ? " is-open" : ""}`} />
        </label>
        {open ? (
          <ul className="admin-pick-results" role="listbox">
            {results.list.length > 0 ? (
              results.list.map((item) => (
                <li key={`${item.value}-${item.label}`}>
                  <button type="button" onClick={() => pick(item.value)}>
                    <span>{item.label}</span>
                    {showKeywords && item.keywords ? <span className="admin-pick-option-key" dir="auto">{item.keywords}</span> : null}
                  </button>
                </li>
              ))
            ) : (
              <li className="admin-pick-more">{query.trim() ? "چیزی پیدا نشد" : "موردی نیست"}</li>
            )}
            {results.more ? <li className="admin-pick-more">برای دیدن بقیه جستجو کنید</li> : null}
          </ul>
        ) : null}
      </div>
      <ul className={`admin-pick-chips${selected.length ? "" : " is-empty"}${wrapChips ? " is-wrap" : ""}`}>
        {selected.map((item) => (
          <li key={item.value}>
            <span className="admin-chip">
              <span>
                {item.label}
                {showKeywords && item.keywords ? <span className="admin-pick-option-key" dir="auto">{item.keywords}</span> : null}
              </span>
              <button
                type="button"
                aria-label={`حذف ${item.label}`}
                onClick={() => onChange(values.filter((id) => id !== item.value))}
              >
                <CloseIcon />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
