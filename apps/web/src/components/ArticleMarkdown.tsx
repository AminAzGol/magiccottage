"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import type { MediaItem } from "../lib/media";

const MEDIA_TOKEN =
  /!\[([^\]]*)\]\(media:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)/gi;

function resolveMarkdown(markdown: string, media: MediaItem[]) {
  const byId = new Map(media.map((item) => [item.id.toLowerCase(), item]));
  return markdown.replace(MEDIA_TOKEN, (_full, alt: string, id: string) => {
    const item = byId.get(id.toLowerCase());
    if (!item || item.kind === "VIDEO") return alt ? `*${alt}*` : "";
    return `![${alt || item.alt || ""}](${item.url})`;
  });
}

export function ArticleMarkdown({
  markdown,
  media,
}: {
  markdown: string;
  media: MediaItem[];
}) {
  const source = resolveMarkdown(markdown, media);
  if (!source.trim()) return null;

  return (
    <div className="article-md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          h1: ({ children }) => <h2>{children}</h2>,
          img: ({ src, alt }) => {
            if (!src || typeof src !== "string") return null;
            const known = media.find((item) => item.url === src && item.width && item.height);
            return (
              <span className="article-figure">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={alt || ""}
                  className="article-md-img"
                  {...(known?.width && known.height ? { width: known.width, height: known.height } : {})}
                />
              </span>
            );
          },
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
