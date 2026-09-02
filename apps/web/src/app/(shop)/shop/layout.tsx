import { Suspense, type ReactNode } from "react";
import { getCategories, getPriceBounds, getTags } from "@/lib/catalog";
import { ShopFiltersFromUrl } from "@/views/ShopFilters";

const FALLBACK_BOUNDS = { min: 0, max: 2_000_000 };

function FilterFallback() {
  return <div className="filter-panel panel" aria-hidden="true" />;
}

async function ShopFilterSlot() {
  const [categories, tags, priceBounds] = await Promise.all([getCategories(), getTags(), getPriceBounds()]);
  return (
    <ShopFiltersFromUrl
      categories={categories ?? []}
      tags={tags ?? []}
      priceBounds={priceBounds ?? FALLBACK_BOUNDS}
    />
  );
}

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="shop-layout">
      <Suspense fallback={<FilterFallback />}>
        <ShopFilterSlot />
      </Suspense>
      {children}
    </div>
  );
}
