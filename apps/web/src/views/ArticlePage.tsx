"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import { formatJalali } from "@magic-cottage/shared";
import { ArticleMarkdown } from "../components/ArticleMarkdown";
import { ProductTile } from "../components/ProductTile";
import type { ArticleDetail, ArticleSection } from "../lib/types";
import type { MediaItem } from "../lib/media";

function ArticleFigure({ item, alt }: { item: MediaItem; alt: string }) {
  if (item.kind === "VIDEO") {
    return <video src={item.url} controls playsInline preload="metadata" />;
  }
  return (
    // Uploads are already resized WebP; skip a second optimizer pass that was serving a tiny srcset.
    // Width and height reserve the box so the photo does not push the article when it arrives.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={item.url}
      alt={item.alt || alt}
      className="article-photo"
      {...(item.width && item.height ? { width: item.width, height: item.height } : {})}
    />
  );
}

function ArticleSectionView({
  section,
  library,
}: {
  section: ArticleSection;
  library: MediaItem[];
}) {
  const media = [...library, ...(section.media ? [section.media] : [])];
  const prose = <ArticleMarkdown markdown={section.markdown} media={media} />;

  if (section.layout === "SINGLE") {
    if (!section.markdown.trim()) return null;
    return <section className="article-section">{prose}</section>;
  }

  if (!section.media && !section.markdown.trim()) return null;

  const mediaCol = section.media ? (
    <div className="article-split-media">
      <ArticleFigure item={section.media} alt="" />
    </div>
  ) : null;
  const textCol = section.markdown.trim() ? <div className="article-split-text">{prose}</div> : null;

  return (
    <section
      className={`article-split${section.mediaSide === "END" ? " is-media-end" : ""}`}
      style={{ "--article-media-share": `${section.mediaShare}%` } as CSSProperties}
    >
      {section.mediaSide === "END" ? (
        <>
          {textCol}
          {mediaCol}
        </>
      ) : (
        <>
          {mediaCol}
          {textCol}
        </>
      )}
    </section>
  );
}

export function ArticlePage({ article }: { article: ArticleDetail }) {
  const cover = article.cover ?? article.media?.[0] ?? null;
  const library = article.library ?? article.media ?? [];
  const firstSplit = article.sections.find((section) => section.layout === "SPLIT" && section.media);
  const showCover = Boolean(cover && !firstSplit);

  return (
    <>
      <nav className="breadcrumb" aria-label="مسیر">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">›</span>
        {article.isAbout ? (
          <span aria-current="page">درباره ما</span>
        ) : (
          <>
            <Link href="/articles">مقالات</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{article.title}</span>
          </>
        )}
      </nav>

      <article className="article-sheet panel">
        <header className="article-head">
          <h1>{article.title}</h1>
          {article.excerpt ? <p className="article-excerpt">{article.excerpt}</p> : null}
          {article.publishedAt ? (
            <p className="article-date">
              <time dateTime={article.publishedAt}>{formatJalali(article.publishedAt)}</time>
            </p>
          ) : null}
        </header>

        {showCover && cover ? (
          <figure className="article-cover">
            <ArticleFigure item={cover} alt={article.title} />
          </figure>
        ) : null}

        <div className="article-body">
          {article.sections.map((section) => (
            <ArticleSectionView key={section.id} section={section} library={library} />
          ))}
        </div>
      </article>

      {article.relatedProducts.length > 0 ? (
        <section className="article-related" aria-labelledby="related-title">
          <div className="section-head">
            <h2 className="section-title" id="related-title">
              از قفسهٔ کلبه
            </h2>
          </div>
          <div className="tile-grid">
            {article.relatedProducts.map((product) => (
              <ProductTile key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
