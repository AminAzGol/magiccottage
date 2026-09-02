import { ShopPage } from "@/views/ShopPage";
import { getCategories, getCollections, getProducts, getTags, shopProductQuery } from "@/lib/catalog";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ categorySlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { categorySlug } = await params;
  const search = parseShopSearch(await searchParams);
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
