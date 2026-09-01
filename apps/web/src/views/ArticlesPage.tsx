import Link from "next/link";
import { CollectionCardLink } from "../components/CollectionCardLink";
import type { ArticleCard } from "../lib/types";

export function ArticlesPage({ articles }: { articles: ArticleCard[] | null }) {
  return (
    <>
      <nav className="breadcrumb" aria-label="مسیر">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">مقالات</span>
      </nav>

      <header className="section-head">
        <h1 className="section-title">مقالات کلبه</h1>
      </header>

      {!articles ? (
        <p className="notice">الان نتوانستیم مقالات را بیاوریم.</p>
      ) : articles.length === 0 ? (
        <p className="notice">هنوز مقاله‌ای روی قفسه نیست.</p>
      ) : (
        <div className="collection-grid">
          {articles.map((article) => (
            <CollectionCardLink
              key={article.id}
              href={`/articles/${article.slug}`}
              kicker="مقاله"
              collection={{
                slug: article.slug,
                name: article.title,
                media: article.cover ? [article.cover] : article.media,
                imageUrl: article.imageUrl,
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
