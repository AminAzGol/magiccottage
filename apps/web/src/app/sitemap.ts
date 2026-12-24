import type { MetadataRoute } from "next";
import { encodeSitePath } from "@magic-cottage/shared";
import { getArticles, getCategories, getCategoryTree, getCollections, getProducts, getThemes } from "@/lib/catalog";
import { canonicalOrigin } from "@/lib/seo";

export const revalidate = 3600;

function loc(origin: string, path: string): MetadataRoute.Sitemap[number] {
  return { url: `${origin}${encodeSitePath(path)}`, changeFrequency: "weekly", priority: path === "/" ? 1 : 0.7 };
}

async function productPaths(): Promise<string[]> {
  const paths: string[] = [];
  let page = 1;
  let pageCount = 1;
  while (page <= pageCount && page <= 50) {
    const data = await getProducts(new URLSearchParams({ page: String(page), pageSize: "48" }));
    if (!data) break;
    paths.push(...data.items.map((item) => `/product/${item.slug}`));
    pageCount = data.pageCount;
    page += 1;
  }
  return paths;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = canonicalOrigin();

  const [tree, flat, collections, articles, products, themes] = await Promise.all([
    getCategoryTree(),
    getCategories(),
    getCollections(),
    getArticles(),
    productPaths(),
    getThemes(),
  ]);

  const types = (tree ?? []).filter((item) => item.isIndexable !== false && (item._count?.primaryProducts ?? item._count?.products ?? 1) > 0);
  const subcategories = types.flatMap((type) =>
    (type.children ?? [])
      .filter((child) => child.isIndexable !== false && (child._count?.subcategoryProducts ?? child._count?.products ?? 1) > 0)
      .map((child) => `/shop/${type.slug}/${child.slug}`),
  );
  const legacyLive = (flat ?? []).filter(
    (item) => item.kind === "LEGACY_THEME" && item.isActive !== false && item.isIndexable !== false,
  );

  return [
    loc(origin, "/"),
    loc(origin, "/shop"),
    loc(origin, "/about"),
    loc(origin, "/articles"),
    ...types.map((item) => loc(origin, `/shop/${item.slug}`)),
    ...subcategories.map((path) => loc(origin, path)),
    ...legacyLive.map((item) => loc(origin, `/shop/${item.slug}`)),
    ...(themes ?? [])
      .filter((theme) => theme.isIndexable && (theme._count?.products ?? 1) > 0)
      .map((theme) => loc(origin, `/theme/${theme.slug}`)),
    ...(collections ?? [])
      .filter((item) => item.isIndexable !== false && (item._count?.products ?? item.products?.length ?? 1) > 0)
      .map((item) => loc(origin, `/collection/${item.slug}`)),
    ...(articles ?? []).map((item) => loc(origin, `/articles/${item.slug}`)),
    ...productPathsMapped(origin, products),
  ];
}

function productPathsMapped(origin: string, paths: string[]) {
  return paths.map((path) => loc(origin, path));
}
