import type { MetadataRoute } from "next";
import { encodeSitePath } from "@magic-cottage/shared";
import { getArticles, getCategories, getCollections, getProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/seo";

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
  const origin = siteUrl();
  if (!origin) return [];

  const [categories, collections, articles, products] = await Promise.all([
    getCategories(),
    getCollections(),
    getArticles(),
    productPaths(),
  ]);

  return [
    loc(origin, "/"),
    loc(origin, "/shop"),
    loc(origin, "/about"),
    loc(origin, "/articles"),
    ...(categories ?? []).map((item) => loc(origin, `/shop/${item.slug}`)),
    ...(collections ?? []).map((item) => loc(origin, `/collection/${item.slug}`)),
    ...(articles ?? []).map((item) => loc(origin, `/articles/${item.slug}`)),
    ...products.map((path) => loc(origin, path)),
  ];
}
