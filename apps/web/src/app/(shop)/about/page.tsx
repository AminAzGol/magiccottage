import { ArticlePage } from "@/views/ArticlePage";
import { getAboutArticle } from "@/lib/catalog";
import { redirectMissingPage } from "@/lib/missing-page";
import { canonicalMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const article = await getAboutArticle();
  if (!article) redirectMissingPage();
  return canonicalMetadata("/about");
}

export default async function Page() {
  const article = await getAboutArticle();
  if (!article) redirectMissingPage();
  return <ArticlePage article={article} />;
}
