import { redirect } from "next/navigation";
import { ArticlePage } from "@/views/ArticlePage";
import { redirectCanonicalSlug } from "@/lib/canonical-slug";
import { getArticle } from "@/lib/catalog";
import { redirectMissingPage } from "@/lib/missing-page";
import { canonicalMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/articles", (await params).slug);
  const article = await getArticle(slug);
  if (!article) redirectMissingPage();
  if (article.isAbout) redirect("/about");
  return canonicalMetadata(`/articles/${slug}`);
}

export default async function Page({ params }: PageProps) {
  const slug = redirectCanonicalSlug("/articles", (await params).slug);
  const article = await getArticle(slug);
  if (!article) redirectMissingPage();
  if (article.isAbout) redirect("/about");
  return <ArticlePage article={article} />;
}
