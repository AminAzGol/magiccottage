import { ShopPage } from "@/views/ShopPage";
import { getCategories, getCollections, getPriceBounds, getProducts, getTags, shopProductQuery } from "@/lib/catalog";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

const FALLBACK_BOUNDS = { min: 0, max: 2_000_000 };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ categorySlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { categorySlug } = await params;
  const search = parseShopSearch(await searchParams);
  const [categories, tags, products, collections, priceBounds] = await Promise.all([
    getCategories(),
    getTags(),
    getProducts(shopProductQuery({ ...search, categorySlug })),
    getCollections(),
    getPriceBounds(),
  ]);

  return (
    <ShopPage
      categorySlug={categorySlug}
      search={search}
      categories={categories ?? []}
      tags={tags ?? []}
      products={products}
      collections={collections ?? []}
      priceBounds={priceBounds ?? FALLBACK_BOUNDS}
    />
  );
}
