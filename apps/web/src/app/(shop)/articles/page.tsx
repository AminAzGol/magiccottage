import { ArticlesPage } from "@/views/ArticlesPage";
import { getArticles } from "@/lib/catalog";
import { canonicalMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = canonicalMetadata("/articles");

export default async function Page() {
  const articles = await getArticles();
  return <ArticlesPage articles={articles} />;
}
