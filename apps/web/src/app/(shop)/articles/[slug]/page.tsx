import { notFound, redirect } from "next/navigation";
import { ArticlePage } from "@/views/ArticlePage";
import { getArticle } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) notFound();
  if (article.isAbout) redirect("/about");
  return <ArticlePage article={article} />;
}
