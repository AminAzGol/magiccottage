import { HomePage } from "@/views/HomePage";
import { getCategories, getFeaturedProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [categories, featured] = await Promise.all([getCategories(), getFeaturedProducts()]);
  return <HomePage categories={categories} featured={featured} />;
}
