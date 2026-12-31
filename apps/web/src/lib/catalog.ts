import { encodePathSegment } from "@magic-cottage/shared";
import { attachArticleImageSizes } from "./image-size";
import type { Category, CollectionCard, CollectionDetail, Paginated, ProductCard, Tag, ArticleCard, ArticleDetail, ThemeCard } from "./types";

const API_ORIGIN = process.env.API_ORIGIN ?? "http://localhost:3000";
const REVALIDATE = 60;
const MUGS_DISPLAY_NAME = "ماگ فانتزی";

function renameShelf<T extends { slug: string; name: string }>(shelf: T): T {
  return shelf.slug === "mugs" ? { ...shelf, name: MUGS_DISPLAY_NAME } : shelf;
}

function renameCategory(category: Category): Category {
  return {
    ...renameShelf(category),
    parent: category.parent ? renameShelf(category.parent) : category.parent,
    children: category.children?.map(renameCategory),
  };
}

function renameProduct(product: ProductCard): ProductCard {
  return {
    ...product,
    shelf: product.shelf ? renameShelf(product.shelf) : product.shelf,
    primaryShelf: product.primaryShelf ? renameShelf(product.primaryShelf) : product.primaryShelf,
    shelves: product.shelves?.map(renameShelf),
  };
}

function renameTheme(theme: ThemeCard): ThemeCard {
  return {
    ...theme,
    shelves: theme.shelves?.map((shelf) => ({
      ...renameShelf(shelf),
      parent: shelf.parent ? renameShelf(shelf.parent) : shelf.parent,
    })),
  };
}

function renameCollection<T extends CollectionCard | CollectionDetail>(collection: T): T {
  return {
    ...collection,
    shelf: collection.shelf ? renameShelf(collection.shelf) : collection.shelf,
    products: collection.products?.map(renameProduct),
  };
}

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
    return (await catalogGet<Category[]>("/categories")).map(renameCategory);
  } catch {
    return null;
  }
}

export async function getCategoryTree(): Promise<Category[] | null> {
  try {
    return (await catalogGet<Category[]>("/categories?tree=1")).map(renameCategory);
  } catch {
    return null;
  }
}

export async function getCategory(slug: string): Promise<Category | null> {
  try {
    return renameCategory(await catalogGet<Category>(`/categories/${encodePathSegment(slug)}`));
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function getSubcategory(parent: string, sub: string): Promise<Category | null> {
  try {
    return renameCategory(await catalogGet<Category>(`/categories/${encodePathSegment(parent)}/${encodePathSegment(sub)}`));
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function getThemes(): Promise<ThemeCard[] | null> {
  try {
    return (await catalogGet<ThemeCard[]>("/themes")).map(renameTheme);
  } catch {
    return null;
  }
}

export async function getTheme(slug: string): Promise<ThemeCard | null> {
  try {
    return renameTheme(await catalogGet<ThemeCard>(`/themes/${encodePathSegment(slug)}`, true));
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
    return (await catalogGet<CollectionCard[]>("/collections", true)).map(renameCollection);
  } catch {
    return null;
  }
}

export async function getCollection(slug: string): Promise<CollectionDetail | null> {
  try {
    return renameCollection(await catalogGet<CollectionDetail>(`/collections/${encodePathSegment(slug)}`, true));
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
    const page = await catalogGet<Paginated<ProductCard>>(`/products?${query}`, true);
    return { ...page, items: page.items.map(renameProduct) };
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
    return renameProduct(await catalogGet<ProductCard>(`/products/${encodePathSegment(slug)}`, true));
  } catch (error) {
    if (error instanceof CatalogError && error.status === 404) return null;
    return null;
  }
}

export async function getRelated(slug: string): Promise<ProductCard[]> {
  try {
    return (await catalogGet<ProductCard[]>(`/products/${encodePathSegment(slug)}/related`, true)).map(renameProduct);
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

export { shopProductQuery } from "./shop-query";
