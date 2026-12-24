import { Suspense, type ReactNode } from "react";
import { ShopFilterFallback } from "@/components/ShopFilterFallback";
import { getCategoryTree, getPriceBounds, getTags } from "@/lib/catalog";
import { ShopFiltersFromUrl } from "@/views/ShopFilters";

const FALLBACK_BOUNDS = { min: 0, max: 2_000_000 };

async function ShopFilterSlot() {
  const [categories, tags, priceBounds] = await Promise.all([getCategoryTree(), getTags(), getPriceBounds()]);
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
      <Suspense fallback={<ShopFilterFallback />}>
        <ShopFilterSlot />
      </Suspense>
      {children}
    </div>
  );
}
