import { HomePage } from "@/views/HomePage";
import { getCollections, getFeaturedProducts, getHomeSettings, getThemes } from "@/lib/catalog";
import { canonicalMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = canonicalMetadata("/");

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
