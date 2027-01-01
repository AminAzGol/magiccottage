import { ProductPage } from "@/views/ProductPage";
import { redirectCanonicalSlug } from "@/lib/canonical-slug";
import { getProduct, getRelated } from "@/lib/catalog";
import { redirectMissingPage } from "@/lib/missing-page";
import { productMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/product", (await params).slug);
  const product = await getProduct(slug);
  if (!product) redirectMissingPage();
  return productMetadata({
    path: `/product/${slug}`,
    name: product.name,
    subtitle: product.subtitle,
    description: product.description,
    typeName: product.primaryShelf?.name ?? product.shelf?.name,
  });
}

export default async function Page({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/product", (await params).slug);
  const product = await getProduct(slug);
  if (!product) redirectMissingPage();
  const related = await getRelated(slug);
  return <ProductPage product={product} related={related} />;
}
