import { ShopPage } from "@/views/ShopPage";
import {
  getCategories,
  getCategory,
  getCategoryTree,
  getCollections,
  getProducts,
  getTags,
  getThemes,
  shopProductQuery,
} from "@/lib/catalog";
import { applyConfiguredRedirect, redirectSubcategoryAtWrongLevel } from "@/lib/catalog-redirect";
import { redirectCanonicalShop } from "@/lib/canonical-slug";
import { redirectMissingPage } from "@/lib/missing-page";
import { listingMetadata, listingSeoTitle } from "@/lib/seo";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ categorySlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: PageProps) {
  const search = parseShopSearch(await searchParams);
  const { categorySlug } = redirectCanonicalShop((await params).categorySlug, search);
  const category = categorySlug ? await getCategory(categorySlug) : null;
  if (!category) redirectMissingPage();
  const products = await getProducts(shopProductQuery({ ...search, categorySlug }));
  return listingMetadata({
    path: `/shop/${categorySlug}`,
    search,
    title: listingSeoTitle(category),
    description: category.seoDescription || category.intro || category.description || undefined,
    indexable: category.isIndexable !== false && category.kind !== "LEGACY_THEME",
    empty: (products?.items.length ?? 0) === 0,
  });
}

export default async function Page({ params, searchParams }: PageProps) {
  const raw = await params;
  const resolved = redirectCanonicalShop(raw.categorySlug, parseShopSearch(await searchParams));
  const categorySlug = resolved.categorySlug;
  const search = resolved.search;
  if (!categorySlug) redirectMissingPage();
  await applyConfiguredRedirect(`/shop/${categorySlug}`);
  const category = await redirectSubcategoryAtWrongLevel(categorySlug);
  if (!category) redirectMissingPage();

  const [categories, tree, tags, products, collections, themes] = await Promise.all([
    getCategories(),
    getCategoryTree(),
    getTags(),
    getProducts(shopProductQuery({ ...search, categorySlug })),
    getCollections(),
    getThemes(),
  ]);
  if (categories && !categories.some((item) => item.slug === categorySlug) && category.kind !== "SUBCATEGORY") {
    redirectMissingPage();
  }

  const treeCategory = tree?.find((item) => item.slug === categorySlug) ?? category;

  return (
    <ShopPage
      categorySlug={categorySlug}
      search={search}
      categories={tree ?? categories ?? []}
      tags={tags ?? []}
      products={products}
      collections={collections ?? []}
      category={treeCategory}
      themes={themes ?? []}
    />
  );
}
