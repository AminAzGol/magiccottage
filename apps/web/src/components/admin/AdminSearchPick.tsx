"use client";

import { useMemo, useState } from "react";
import { matchesQuery } from "../../lib/admin-search";
import { CloseIcon, SearchIcon } from "../Icons";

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
}) {
  const [query, setQuery] = useState("");

  const selected = values.map(
    (id) => options.find((option) => option.value === id) ?? { value: id, label: id },
  );

  const results = useMemo(() => {
    const q = query.trim();
    if (requireQuery && !q) {
      const clear = emptyLabel && !multiple && values.length > 0 ? [{ value: "", label: emptyLabel }] : [];
      return { list: clear, more: false };
    }
    const pool = options.filter((option) => !values.includes(option.value));
    const filtered = pool.filter((option) => matchesQuery(query, option.label, option.keywords));
    const clear =
      emptyLabel && !multiple && values.length > 0 && matchesQuery(query, emptyLabel)
        ? [{ value: "", label: emptyLabel }]
        : [];
    const exact = options.some((option) => option.label === q || option.value === q);
    const create =
      allowCreate && q && !exact && !values.includes(q) ? [{ value: q, label: `افزودن «${q}»` }] : [];
    const list = [...create, ...clear, ...filtered];
    const limit = q ? 12 : 8;
    return { list: list.slice(0, limit), more: list.length > limit };
  }, [allowCreate, emptyLabel, multiple, options, query, requireQuery, values]);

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
  }

  if (disabled) {
    return <p className="field-hint">{disabledHint ?? "ابتدا گزینهٔ لازم را انتخاب کنید."}</p>;
  }

  return (
    <div className="admin-pick">
      {selected.length > 0 ? (
        <ul className="admin-pick-chips">
          {selected.map((item) => (
            <li key={item.value}>
              <span className="admin-chip">
                {item.label}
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
      ) : null}
      <label className="admin-search">
        <SearchIcon />
        <span className="sr-only">{placeholder}</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            const first = results.list[0];
            if (first) pick(first.value);
          }}
        />
      </label>
      {results.list.length > 0 ? (
        <ul className="admin-pick-results">
          {results.list.map((item) => (
            <li key={`${item.value}-${item.label}`}>
              <button type="button" onClick={() => pick(item.value)}>
                {item.label}
              </button>
            </li>
          ))}
          {results.more ? <li className="admin-pick-more">برای دیدن بقیه جستجو کنید</li> : null}
        </ul>
      ) : (
        <p className="field-hint">{query.trim() ? "چیزی پیدا نشد" : "برای افزودن جستجو کنید"}</p>
      )}
    </div>
  );
}
