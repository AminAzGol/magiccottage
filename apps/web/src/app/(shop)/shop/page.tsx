import { ShopPage } from "@/views/ShopPage";
import { getCategories, getCollections, getPriceBounds, getProducts, getTags, shopProductQuery } from "@/lib/catalog";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

const FALLBACK_BOUNDS = { min: 0, max: 2_000_000 };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const search = parseShopSearch(await searchParams);
  const [categories, tags, products, collections, priceBounds] = await Promise.all([
    getCategories(),
    getTags(),
    getProducts(shopProductQuery(search)),
    getCollections(),
    getPriceBounds(),
  ]);

  return (
    <ShopPage
      search={search}
      categories={categories ?? []}
      tags={tags ?? []}
      products={products}
      collections={collections ?? []}
      priceBounds={priceBounds ?? FALLBACK_BOUNDS}
    />
  );
}
