import { ThemePage } from "@/views/ThemePage";
import { getCategoryTree, getCollections, getProducts, getTheme, getThemes, shopProductQuery } from "@/lib/catalog";
import { applyConfiguredRedirect } from "@/lib/catalog-redirect";
import { redirectCanonicalSlug } from "@/lib/canonical-slug";
import { redirectMissingPage } from "@/lib/missing-page";
import { listingMetadata, listingSeoTitle } from "@/lib/seo";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: PageProps) {
  const slug = redirectCanonicalSlug("/theme", (await params).slug);
  const search = parseShopSearch(await searchParams);
  const theme = await getTheme(slug);
  if (!theme) redirectMissingPage();
  const products = await getProducts(shopProductQuery({ ...search, themeSlug: slug }));
  return listingMetadata({
    path: `/theme/${slug}`,
    search,
    title: listingSeoTitle(theme),
    description: theme?.seoDescription || theme?.intro || undefined,
    indexable: theme?.isIndexable === true,
    empty: (products?.items.length ?? 0) === 0,
  });
}

export default async function Page({ params, searchParams }: PageProps) {
  const slug = redirectCanonicalSlug("/theme", (await params).slug);
  const search = parseShopSearch(await searchParams);
  await applyConfiguredRedirect(`/theme/${slug}`);
  const theme = await getTheme(slug);
  if (!theme) redirectMissingPage();
  const [products, collections, themes, categories] = await Promise.all([
    getProducts(shopProductQuery({ ...search, themeSlug: slug })),
    getCollections(),
    getThemes(),
    getCategoryTree(),
  ]);
  return (
    <ThemePage
      theme={theme}
      search={search}
      products={products}
      collections={(collections ?? []).filter((collection) => theme.collections?.some((item) => item.id === collection.id))}
      relatedThemes={themes ?? []}
      categories={categories ?? []}
    />
  );
}
