import { permanentRedirect } from "next/navigation";
import { canonicalMugThemeSlug, encodeSitePath } from "@magic-cottage/shared";
import { ShopPage } from "@/views/ShopPage";
import {
  getCategory,
  getCategoryTree,
  getCollections,
  getProducts,
  getSubcategory,
  getTags,
  getThemes,
  shopProductQuery,
} from "@/lib/catalog";
import { applyConfiguredRedirect } from "@/lib/catalog-redirect";
import { redirectCanonicalShop } from "@/lib/canonical-slug";
import { redirectMissingPage } from "@/lib/missing-page";
import { listingMetadata, listingSeoTitle } from "@/lib/seo";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ categorySlug: string; subSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: PageProps) {
  const raw = await params;
  const search = parseShopSearch(await searchParams);
  const { categorySlug, subcategorySlug } = redirectCanonicalShop(raw.categorySlug, search, raw.subSlug);
  const sub = categorySlug && subcategorySlug ? await getSubcategory(categorySlug, subcategorySlug) : null;
  const products =
    categorySlug && sub
      ? await getProducts(shopProductQuery({ ...search, categorySlug, subcategorySlug: sub.slug }))
      : null;
  return listingMetadata({
    path: `/shop/${categorySlug}/${subcategorySlug ?? raw.subSlug}`,
    search,
    title: listingSeoTitle(sub),
    description: sub?.seoDescription || sub?.intro || sub?.description || undefined,
    indexable: sub?.isIndexable !== false,
    empty: (products?.items.length ?? 0) === 0,
  });
}

export default async function Page({ params, searchParams }: PageProps) {
  const raw = await params;
  const resolved = redirectCanonicalShop(raw.categorySlug, parseShopSearch(await searchParams), raw.subSlug);
  const categorySlug = resolved.categorySlug;
  const subcategorySlug = resolved.subcategorySlug;
  const search = resolved.search;
  if (!categorySlug || !subcategorySlug) redirectMissingPage();
  await applyConfiguredRedirect(`/shop/${categorySlug}/${subcategorySlug}`);
  if (categorySlug === "mugs") {
    const canonical = canonicalMugThemeSlug(subcategorySlug);
    if (canonical && canonical !== subcategorySlug) {
      permanentRedirect(encodeSitePath(`/shop/mugs/${canonical}`));
    }
  }

  const subcategory = await getSubcategory(categorySlug, subcategorySlug);
  if (!subcategory) {
    const maybe = await getCategory(raw.subSlug);
    if (maybe?.kind === "SUBCATEGORY" && maybe.parent?.slug) {
      permanentRedirect(encodeSitePath(`/shop/${maybe.parent.slug}/${maybe.slug}`));
    }
    redirectMissingPage();
  }

  const [tree, tags, products, collections, themes, category] = await Promise.all([
    getCategoryTree(),
    getTags(),
    getProducts(shopProductQuery({ ...search, categorySlug, subcategorySlug: subcategory.slug })),
    getCollections(),
    getThemes(),
    getCategory(categorySlug),
  ]);

  return (
    <ShopPage
      categorySlug={categorySlug}
      subcategorySlug={subcategory.slug}
      search={search}
      categories={tree ?? []}
      tags={tags ?? []}
      products={products}
      collections={collections ?? []}
      category={tree?.find((item) => item.slug === categorySlug) ?? category}
      subcategory={subcategory}
      themes={themes ?? []}
    />
  );
}
