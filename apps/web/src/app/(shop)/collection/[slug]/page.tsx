import { notFound } from "next/navigation";
import { CollectionPage } from "@/views/CollectionPage";
import { redirectCanonicalSlug } from "@/lib/canonical-slug";
import { getCollection } from "@/lib/catalog";
import { listingMetadata } from "@/lib/seo";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const slug = redirectCanonicalSlug("/collection", (await params).slug);
  const collection = await getCollection(slug);
  return listingMetadata({
    path: `/collection/${slug}`,
    search: parseShopSearch({}),
    title: collection?.name,
    description: collection?.intro || collection?.description || undefined,
    indexable: collection?.isIndexable !== false,
    empty: (collection?.products.length ?? 0) === 0,
  });
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = redirectCanonicalSlug("/collection", (await params).slug);
  const collection = await getCollection(slug);
  if (!collection) notFound();
  return <CollectionPage collection={collection} />;
}
