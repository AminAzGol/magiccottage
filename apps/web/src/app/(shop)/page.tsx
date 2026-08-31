import { HomePage } from "@/views/HomePage";
import { getCategories, getCollections, getFeaturedProducts, getHomeSettings } from "@/lib/catalog";

export const dynamic = "force-dynamic";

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
