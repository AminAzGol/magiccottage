import { ShopPage } from "@/views/ShopPage";
import { getCategories, getCollections, getProducts, getTags, shopProductQuery } from "@/lib/catalog";
import { redirectCanonicalShop } from "@/lib/canonical-slug";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ categorySlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await params;
  const resolved = redirectCanonicalShop(raw.categorySlug, parseShopSearch(await searchParams));
  const categorySlug = resolved.categorySlug;
  const search = resolved.search;
  const [categories, tags, products, collections] = await Promise.all([
    getCategories(),
    getTags(),
    getProducts(shopProductQuery({ ...search, categorySlug })),
    getCollections(),
  ]);

  return (
    <ShopPage
      categorySlug={categorySlug}
      search={search}
      categories={categories ?? []}
      tags={tags ?? []}
      products={products}
      collections={collections ?? []}
    />
  );
}
