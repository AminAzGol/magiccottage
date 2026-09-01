import { ArticlesPage } from "@/views/ArticlesPage";
import { getArticles } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Page() {
  const articles = await getArticles();
  return <ArticlesPage articles={articles} />;
}
