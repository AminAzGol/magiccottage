import { notFound } from "next/navigation";
import { ThemePage } from "@/views/ThemePage";
import { getCategoryTree, getCollections, getProducts, getTheme, getThemes, shopProductQuery } from "@/lib/catalog";
import { applyConfiguredRedirect } from "@/lib/catalog-redirect";
import { redirectCanonicalSlug } from "@/lib/canonical-slug";
import { listingMetadata } from "@/lib/seo";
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
  const products = theme ? await getProducts(shopProductQuery({ ...search, themeSlug: slug })) : null;
  return listingMetadata({
    path: `/theme/${slug}`,
    search,
    title: theme?.seoTitle || theme?.name,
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
  if (!theme) notFound();
  const [products, types, collections, themes] = await Promise.all([
    getProducts(shopProductQuery({ ...search, themeSlug: slug })),
    getCategoryTree(),
    getCollections(),
    getThemes(),
  ]);
  return (
    <ThemePage
      theme={theme}
      search={search}
      products={products}
      types={types ?? []}
      collections={(collections ?? []).filter((collection) => theme.collections?.some((item) => item.id === collection.id))}
      relatedThemes={themes ?? []}
    />
  );
}
