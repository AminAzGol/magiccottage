import { notFound } from "next/navigation";
import { ArticlePage } from "@/views/ArticlePage";
import { getAboutArticle } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Page() {
  const article = await getAboutArticle();
  if (!article) notFound();
  return <ArticlePage article={article} />;
}
