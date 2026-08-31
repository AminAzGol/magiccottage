"use client";

import { PlusIcon, SearchIcon } from "../Icons";

export function AdminListBar({
  title,
  query,
  onQuery,
  searchPlaceholder = "جستجو",
  onAdd,
  addLabel,
  children,
}: {
  title: string;
  query: string;
  onQuery: (value: string) => void;
  searchPlaceholder?: string;
  onAdd?: () => void;
  addLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="admin-list-bar panel">
      <div className="admin-list-bar-top">
        <h1>{title}</h1>
        {onAdd ? (
          <button type="button" className="wax-seal wax-seal--sm" onClick={onAdd}>
            <PlusIcon />
            {addLabel ?? "افزودن"}
          </button>
        ) : null}
      </div>
      <label className="admin-search">
        <SearchIcon />
        <span className="sr-only">{searchPlaceholder}</span>
        <input
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder={searchPlaceholder}
        />
      </label>
      {children ? <div className="admin-filters">{children}</div> : null}
    </header>
  );
}
