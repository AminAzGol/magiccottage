import { encodeSitePath } from "@magic-cottage/shared";
import type { Metadata } from "next";
import type { ShopSearch } from "./shop-query";
import { canonicalSiteOrigin } from "./site-redirect";

export function googleSiteVerification(): string | undefined {
  const token = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  if (!token || /[<>"']/.test(token)) return undefined;
  return token;
}

export function siteUrl(): string {
  return canonicalSiteOrigin();
}

export function canonicalOrigin(): string {
  return siteUrl();
}

export function canonicalUrl(path: string): string {
  return `${siteUrl()}${encodeSitePath(path)}`;
}

export function canonicalMetadata(path: string): Metadata {
  const canonical = canonicalUrl(path);
  return {
    alternates: { canonical },
    openGraph: { url: canonical },
  };
}

const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;

function plainText(value: string | null | undefined) {
  return (value ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function clipAtWord(text: string, limit: number) {
  if (text.length <= limit) return text;
  const slice = text.slice(0, limit + 1);
  const cut = Math.max(slice.lastIndexOf(" "), slice.lastIndexOf("،"), slice.lastIndexOf("؛"));
  return (cut >= Math.floor(limit * 0.7) ? slice.slice(0, cut) : text.slice(0, limit)).trim();
}

export function productTypePhrase(typeName?: string | null, subtitle?: string | null) {
  const type = plainText(typeName);
  let detail = plainText(subtitle);
  if (type.startsWith("ماگ") && detail.startsWith("ماگ ")) detail = detail.slice("ماگ ".length).trim();
  if (type && detail && detail.includes(type)) return detail;
  return [type, detail].filter(Boolean).join(" ");
}

export function productPageTitle(name: string, subtitle?: string | null, typeName?: string | null) {
  const productName = plainText(name);
  const detail = productTypePhrase(typeName, subtitle);
  const candidates = [
    detail ? `${productName} — ${detail}` : "",
    productName,
  ].filter(Boolean);
  return candidates.find((candidate) => candidate.length <= TITLE_LIMIT) ?? productName;
}

export function productPageDescription(input: { name: string; subtitle?: string | null; description?: string | null }) {
  const summary = [plainText(input.subtitle), plainText(input.description)].filter(Boolean).join(" ");
  return clipAtWord(summary || plainText(input.name), DESCRIPTION_LIMIT);
}

export function productMetadata(input: {
  path: string;
  name: string;
  subtitle?: string | null;
  description?: string | null;
  typeName?: string | null;
}): Metadata {
  const canonical = canonicalUrl(input.path);
  const title = productPageTitle(input.name, input.subtitle, input.typeName);
  const description = productPageDescription(input);
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical },
  };
}

export function listingHeading(input?: { h1?: string | null; name?: string | null } | null, fallback = "") {
  const heading = (input?.h1 ?? "").trim();
  if (heading) return heading;
  return (input?.name ?? "").trim() || fallback;
}

export function listingSeoTitle(input?: { seoTitle?: string | null; h1?: string | null; name?: string | null } | null) {
  const seoTitle = (input?.seoTitle ?? "").trim();
  if (seoTitle) return seoTitle;
  return listingHeading(input);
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
  const canonical = canonicalUrl(canonicalPath);
  return {
    ...(input.title ? { title: input.title } : {}),
    ...(input.description ? { description: input.description } : {}),
    robots: { index: robotsIndex, follow: true },
    alternates: { canonical },
    openGraph: {
      url: canonical,
      ...(input.title ? { title: input.title } : {}),
      ...(input.description ? { description: input.description } : {}),
    },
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
