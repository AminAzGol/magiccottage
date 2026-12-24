import { ShopPage } from "@/views/ShopPage";
import { getCategoryTree, getCollections, getProducts, getTags, getThemes, shopProductQuery } from "@/lib/catalog";
import { redirectCanonicalShop } from "@/lib/canonical-slug";
import { listingMetadata } from "@/lib/seo";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const search = parseShopSearch(await searchParams);
  const products = await getProducts(shopProductQuery(search));
  return listingMetadata({
    path: "/shop",
    search,
    title: "فروشگاه",
    empty: (products?.items.length ?? 0) === 0,
  });
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const search = redirectCanonicalShop(undefined, parseShopSearch(await searchParams)).search;
  const [categories, tags, products, collections, themes] = await Promise.all([
    getCategoryTree(),
    getTags(),
    getProducts(shopProductQuery(search)),
    getCollections(),
    getThemes(),
  ]);

  return (
    <ShopPage
      search={search}
      categories={categories ?? []}
      tags={tags ?? []}
      products={products}
      collections={collections ?? []}
      themes={themes ?? []}
    />
  );
}
