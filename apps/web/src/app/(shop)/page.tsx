import { HomePage } from "@/views/HomePage";
import { getCollections, getFeaturedProducts, getHomeSettings, getThemes } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [themes, collections, featured, home] = await Promise.all([
    getThemes(),
    getCollections(),
    getFeaturedProducts(),
    getHomeSettings(),
  ]);
  return (
    <HomePage
      themes={themes}
      collections={collections}
      featured={featured}
      promoText={home?.promoText ?? ""}
    />
  );
}
