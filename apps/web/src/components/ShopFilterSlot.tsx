import { Suspense } from "react";
import { ShopFilterFallback } from "@/components/ShopFilterFallback";
import { getPriceBounds } from "@/lib/catalog";
import { ShopFiltersFromUrl } from "@/views/ShopFilters";

const FALLBACK_BOUNDS = { min: 0, max: 2_000_000 };

async function ShopFilterControls() {
  const priceBounds = await getPriceBounds();
  return <ShopFiltersFromUrl priceBounds={priceBounds ?? FALLBACK_BOUNDS} />;
}

export function ShopFilterSlot() {
  return (
    <Suspense fallback={<ShopFilterFallback />}>
      <ShopFilterControls />
    </Suspense>
  );
}
