import { CollectionPage } from "@/views/CollectionPage";
import { redirectCanonicalSlug } from "@/lib/canonical-slug";
import { getCollection } from "@/lib/catalog";
import { redirectMissingPage } from "@/lib/missing-page";
import { canonicalMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/collection", (await params).slug);
  const collection = await getCollection(slug);
  if (!collection) redirectMissingPage();
  return canonicalMetadata(`/collection/${slug}`);
}

export default async function Page({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/collection", (await params).slug);
  const collection = await getCollection(slug);
  if (!collection) redirectMissingPage();
  return <CollectionPage collection={collection} />;
}
