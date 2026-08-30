import { notFound } from "next/navigation";
import { ProductPage } from "@/views/ProductPage";
import { getProduct, getRelated } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const related = await getRelated(slug);
  return <ProductPage product={product} related={related} />;
}
