import { encodePathSegment } from "@magic-cottage/shared";
import { attachArticleImageSizes } from "./image-size";
import type { Category, CollectionCard, CollectionDetail, Paginated, ProductCard, Tag, ArticleCard, ArticleDetail, ThemeCard } from "./types";

const API_ORIGIN = process.env.API_ORIGIN ?? "http://localhost:3000";
const REVALIDATE = 60;

export class CatalogError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function catalogGet<T>(path: string, live = false): Promise<T> {
  const res = await fetch(`${API_ORIGIN}/api${path}`, {
    headers: { accept: "application/json" },
    ...(live ? { cache: "no-store" as const } : { next: { revalidate: REVALIDATE } }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new CatalogError("قفسه در دسترس نیست", res.status);
  }
  return res.json() as Promise<T>;
}

export async function getCategories(): Promise<Category[] | null> {
  try {
    return await catalogGet<Category[]>("/categories");
  } catch {
    return null;
  }
}

export async function getCategoryTree(): Promise<Category[] | null> {
  try {
    return await catalogGet<Category[]>("/categories?tree=1");
  } catch {
    return null;
  }
}

export async function getCategory(slug: string): Promise<Category | null> {
  try {
    return await catalogGet<Category>(`/categories/${encodePathSegment(slug)}`);
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function getSubcategory(parent: string, sub: string): Promise<Category | null> {
  try {
    return await catalogGet<Category>(`/categories/${encodePathSegment(parent)}/${encodePathSegment(sub)}`);
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function getThemes(): Promise<ThemeCard[] | null> {
  try {
    return await catalogGet<ThemeCard[]>("/themes");
  } catch {
    return null;
  }
}

export async function getTheme(slug: string): Promise<ThemeCard | null> {
  try {
    return await catalogGet<ThemeCard>(`/themes/${encodePathSegment(slug)}`, true);
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function lookupRedirect(path: string): Promise<{ targetPath: string; statusCode: number } | null> {
  try {
    return await catalogGet<{ targetPath: string; statusCode: number }>(
      `/redirects/lookup?path=${encodeURIComponent(path)}`,
      true,
    );
  } catch {
    return null;
  }
}

export async function getCollections(): Promise<CollectionCard[] | null> {
  try {
    return await catalogGet<CollectionCard[]>("/collections", true);
  } catch {
    return null;
  }
}

export async function getCollection(slug: string): Promise<CollectionDetail | null> {
  try {
    return await catalogGet<CollectionDetail>(`/collections/${encodePathSegment(slug)}`, true);
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function getHomeSettings(): Promise<{ promoText: string } | null> {
  try {
    return await catalogGet<{ promoText: string }>("/settings/home", true);
  } catch {
    return null;
  }
}

export async function getTags(): Promise<Tag[] | null> {
  try {
    return await catalogGet<Tag[]>("/tags");
  } catch {
    return null;
  }
}

export async function getProducts(query: URLSearchParams): Promise<Paginated<ProductCard> | null> {
  try {
    return await catalogGet<Paginated<ProductCard>>(`/products?${query}`, true);
  } catch {
    return null;
  }
}

export async function getFeaturedProducts(): Promise<Paginated<ProductCard> | null> {
  const query = new URLSearchParams({ featured: "true", pageSize: "4" });
  return getProducts(query);
}

export async function getProduct(slug: string): Promise<ProductCard | null> {
  try {
    return await catalogGet<ProductCard>(`/products/${encodePathSegment(slug)}`, true);
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function getRelated(slug: string): Promise<ProductCard[]> {
  try {
    return await catalogGet<ProductCard[]>(`/products/${encodePathSegment(slug)}/related`, true);
  } catch {
    return [];
  }
}

export async function getArticles(): Promise<ArticleCard[] | null> {
  try {
    return await catalogGet<ArticleCard[]>("/articles", true);
  } catch {
    return null;
  }
}

export async function getArticle(slug: string): Promise<ArticleDetail | null> {
  try {
    const article = await catalogGet<ArticleDetail>(`/articles/${encodePathSegment(slug)}`, true);
    return await attachArticleImageSizes(article);
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function getAboutArticle(): Promise<ArticleDetail | null> {
  try {
    const article = await catalogGet<ArticleDetail>("/articles/about", true);
    return await attachArticleImageSizes(article);
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function getPriceBounds(): Promise<{ min: number; max: number } | null> {
  try {
    return await catalogGet<{ min: number; max: number }>("/products/price-bounds");
  } catch {
    return null;
  }
}

export function shopProductQuery(input: {
  categorySlug?: string;
  subcategorySlug?: string;
  themeSlug?: string;
  q?: string;
  tag?: string;
  sort?: string;
  minPrice?: string;
  maxPrice?: string;
  page?: string;
  craft?: string;
  inStock?: string;
  theme?: string;
}): URLSearchParams {
  const query = new URLSearchParams();
  if (input.categorySlug) query.set("category", input.categorySlug);
  if (input.subcategorySlug) query.set("subcategory", input.subcategorySlug);
  if (input.themeSlug) query.set("theme", input.themeSlug);
  if (input.theme) query.set("theme", input.theme);
  if (input.q) query.set("q", input.q);
  if (input.tag) query.set("tag", input.tag);
  if (input.sort) query.set("sort", input.sort);
  if (input.minPrice) query.set("minPrice", input.minPrice);
  if (input.maxPrice) query.set("maxPrice", input.maxPrice);
  if (input.craft) query.set("craft", input.craft);
  if (input.inStock) query.set("inStock", input.inStock);
  query.set("page", input.page || "1");
  query.set("pageSize", "12");
  return query;
}
