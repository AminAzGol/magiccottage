import { CollectionPage } from "@/views/CollectionPage";
import { redirectCanonicalSlug } from "@/lib/canonical-slug";
import { getCollection } from "@/lib/catalog";
import { redirectMissingPage } from "@/lib/missing-page";
import { listingMetadata } from "@/lib/seo";
import { parseShopSearch } from "@/lib/shop-query";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/collection", (await params).slug);
  const collection = await getCollection(slug);
  if (!collection) redirectMissingPage();
  return listingMetadata({
    path: `/collection/${slug}`,
    search: parseShopSearch({}),
    title: collection.name,
    description: collection.intro || collection.description || undefined,
    indexable: collection.isIndexable !== false,
    empty: (collection.products.length ?? 0) === 0,
  });
}

export default async function Page({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/collection", (await params).slug);
  const collection = await getCollection(slug);
  if (!collection) redirectMissingPage();
  return <CollectionPage collection={collection} />;
}
