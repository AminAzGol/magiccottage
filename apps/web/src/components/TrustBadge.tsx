"use client";

import { useState, type MouseEvent, type ReactNode } from "react";

export function TrustBadge({
  href,
  src,
  alt,
  width,
  height,
  id,
  title,
  referrerPolicy,
  onClick,
}: {
  href: string;
  src: string;
  alt: string;
  width: number;
  height: number;
  id?: string;
  title?: string;
  referrerPolicy?: "origin" | "no-referrer" | "same-origin" | "strict-origin" | "origin-when-cross-origin" | "strict-origin-when-cross-origin" | "unsafe-url";
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const [failed, setFailed] = useState(false);

  let media: ReactNode;
  if (failed) {
    media = (
      <span className="footer-badge-fallback">
        {alt}
      </span>
    );
  } else {
    media = (
      <img
        referrerPolicy={referrerPolicy}
        src={src}
        alt={alt}
        id={id}
        width={width}
        height={height}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <a
      referrerPolicy={referrerPolicy}
      target="_blank"
      rel="noopener"
      href={href}
      title={title}
      onClick={onClick}
    >
      {media}
    </a>
  );
}
