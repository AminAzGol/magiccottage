import { ChevronIcon, FilterIcon, SearchIcon } from "./Icons";

const SORTS = ["تازه‌ترین", "ارزان‌ترین", "گران‌ترین", "بر اساس نام"];

/**
 * Same chrome as the closed mobile filter and the desktop filter column,
 * so the real controls can replace this without moving the product grid.
 */
export function ShopFilterFallback() {
  return (
    <aside className="filter-panel panel" aria-hidden="true">
      <div className="filter-toggle">
        <FilterIcon />
        پالایش و مرتب‌سازی
        <ChevronIcon className="filter-chevron" />
      </div>
      <div className="filter-body">
        <h2 className="filter-heading">پالایش</h2>
        <div className="form-row">
          جستجو
          <span className="field-shell">
            <SearchIcon className="field-shell-icon" />
            <span className="filter-fallback-field" />
          </span>
        </div>
        <div className="form-row">
          <span>دسته</span>
          <span className="select-trigger">
            <span>همهٔ دسته‌ها</span>
            <ChevronIcon className="select-chevron" />
          </span>
        </div>
        <div className="form-row">
          <span>برچسب</span>
          <span className="select-trigger">
            <span>همهٔ برچسب‌ها</span>
            <ChevronIcon className="select-chevron" />
          </span>
        </div>
        <fieldset className="choice-list">
          <legend>مرتب‌سازی</legend>
          {SORTS.map((label, index) => (
            <div key={label} className={`choice${index === 0 ? " is-selected" : ""}`}>
              <span className="choice-mark" />
              <span className="choice-label">{label}</span>
            </div>
          ))}
        </fieldset>
        <fieldset className="price-range">
          <legend>محدودهٔ قیمت</legend>
          <p className="range-readout">از ۰ تا ۲٬۰۰۰٬۰۰۰ تومان</p>
          <div className="range-slider" />
        </fieldset>
      </div>
    </aside>
  );
}
