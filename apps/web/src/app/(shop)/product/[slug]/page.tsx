import { ProductPage } from "@/views/ProductPage";
import { redirectCanonicalSlug } from "@/lib/canonical-slug";
import { getProduct, getRelated } from "@/lib/catalog";
import { redirectMissingPage } from "@/lib/missing-page";
import { canonicalMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/product", (await params).slug);
  const product = await getProduct(slug);
  if (!product) redirectMissingPage();
  return canonicalMetadata(`/product/${slug}`);
}

export default async function Page({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/product", (await params).slug);
  const product = await getProduct(slug);
  if (!product) redirectMissingPage();
  const related = await getRelated(slug);
  return <ProductPage product={product} related={related} />;
}
