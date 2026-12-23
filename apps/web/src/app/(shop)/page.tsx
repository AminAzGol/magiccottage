import { HomePage } from "@/views/HomePage";
import { getCategories, getCollections, getFeaturedProducts, getHomeSettings } from "@/lib/catalog";
import { canonicalMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = canonicalMetadata("/");

export default async function Page() {
  const [categories, collections, featured, home] = await Promise.all([
    getCategories(),
    getCollections(),
    getFeaturedProducts(),
    getHomeSettings(),
  ]);
  return (
    <HomePage
      categories={categories}
      collections={collections}
      featured={featured}
      promoText={home?.promoText ?? ""}
    />
  );
}
