import { notFound } from "next/navigation";
import { CollectionPage } from "@/views/CollectionPage";
import { redirectCanonicalSlug } from "@/lib/canonical-slug";
import { getCollection } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const slug = redirectCanonicalSlug("/collection", (await params).slug);
  const collection = await getCollection(slug);
  if (!collection) notFound();
  return <CollectionPage collection={collection} />;
}
