import { ShopPage } from "@/views/ShopPage";
import { getCategories, getCollections, getProducts, getTags, shopProductQuery } from "@/lib/catalog";
import { redirectCanonicalShop } from "@/lib/canonical-slug";
import { canonicalMetadata } from "@/lib/seo";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";
export const metadata = canonicalMetadata("/shop");

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const search = redirectCanonicalShop(undefined, parseShopSearch(await searchParams)).search;
  const [categories, tags, products, collections] = await Promise.all([
    getCategories(),
    getTags(),
    getProducts(shopProductQuery(search)),
    getCollections(),
  ]);

  return (
    <ShopPage
      search={search}
      categories={categories ?? []}
      tags={tags ?? []}
      products={products}
      collections={collections ?? []}
    />
  );
}
