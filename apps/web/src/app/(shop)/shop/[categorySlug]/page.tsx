import { ShopPage } from "@/views/ShopPage";
import { getCategories, getCollections, getProducts, getTags, shopProductQuery } from "@/lib/catalog";
import { redirectCanonicalShop } from "@/lib/canonical-slug";
import { redirectMissingPage } from "@/lib/missing-page";
import { canonicalMetadata } from "@/lib/seo";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ categorySlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function resolveCategory(categorySlug: string | undefined) {
  if (!categorySlug) return;
  const categories = await getCategories();
  if (categories && !categories.some((item) => item.slug === categorySlug)) redirectMissingPage();
}

export async function generateMetadata({ params, searchParams }: PageProps) {
  const { categorySlug } = redirectCanonicalShop(
    (await params).categorySlug,
    parseShopSearch(await searchParams),
  );
  await resolveCategory(categorySlug);
  return canonicalMetadata(categorySlug ? `/shop/${categorySlug}` : "/shop");
}

export default async function Page({ params, searchParams }: PageProps) {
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
  if (categorySlug && categories && !categories.some((item) => item.slug === categorySlug)) {
    redirectMissingPage();
  }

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
