import { encodeSitePath } from "@magic-cottage/shared";
import type { Metadata } from "next";
import type { ShopSearch } from "./shop-query";

export function googleSiteVerification(): string | undefined {
  const token = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  if (!token || /[<>"']/.test(token)) return undefined;
  return token;
}

export function siteUrl(): string | undefined {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

export function canonicalOrigin(): string {
  return siteUrl() ?? "https://magiccotage.ir";
}

export function canonicalUrl(path: string): string {
  return `${canonicalOrigin()}${encodeSitePath(path)}`;
}

export function canonicalMetadata(path: string): Metadata {
  return {
    alternates: { canonical: canonicalUrl(path) },
  };
}

export function listingHasFacets(search: ShopSearch) {
  return Boolean(
    search.q ||
      search.tag ||
      search.craft ||
      search.inStock ||
      search.minPrice ||
      search.maxPrice ||
      (search.sort && search.sort !== "newest"),
  );
}

export function listingMetadata(input: {
  path: string;
  search: ShopSearch;
  title?: string;
  description?: string;
  indexable?: boolean;
  empty?: boolean;
}): Metadata {
  const page = Number(input.search.page) || 1;
  const facets = listingHasFacets(input.search);
  const paginatedOnly = page > 1 && !facets;
  const robotsIndex = input.indexable !== false && !input.empty && !facets;
  const canonicalPath = facets ? input.path : paginatedOnly ? `${input.path}?page=${page}` : input.path;
  return {
    ...(input.title ? { title: input.title } : {}),
    ...(input.description ? { description: input.description } : {}),
    robots: { index: robotsIndex, follow: true },
    alternates: { canonical: canonicalUrl(canonicalPath) },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}

export function itemListJsonLd(input: { name: string; path: string; items: { name: string; path: string }[] }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    url: canonicalUrl(input.path),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: input.items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: canonicalUrl(item.path),
      })),
    },
  };
}

export function faqJsonLd(faq: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}
