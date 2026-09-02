export function RouteLoading() {
  return (
    <div className="route-loading" aria-busy="true" aria-live="polite">
      <span className="route-spinner" aria-hidden="true" />
      <p className="sr-only">در حال بارگذاری…</p>
    </div>
  );
}
