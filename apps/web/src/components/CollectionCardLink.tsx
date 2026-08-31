"use client";

import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { MediaCarousel } from "./MediaGallery";
import { PromoBadge } from "./PromoBadge";
import { listingMedia } from "../lib/media";
import type { CollectionCard } from "../lib/types";

export function CollectionCardLink({
  collection,
  sizes = "(min-width: 1024px) 370px, (min-width: 600px) 31vw, 50vw",
}: {
  collection: CollectionCard;
  sizes?: string;
}) {
  const items = listingMedia(collection);

  return (
    <div className="collection-card">
      {items.length ? (
        <MediaCarousel items={items} alt={collection.name} sizes={sizes} />
      ) : (
        <span className="tile-art-empty" aria-hidden="true">✦</span>
      )}
      <Link href={`/collection/${collection.slug}`} className="collection-label">
        <strong>{collection.name}</strong>
        {collection.discountPercent ? (
          <PromoBadge promo={{ title: `${formatNumberFa(collection.discountPercent)}٪ تخفیف مجموعه` }} />
        ) : collection._count ? (
          <small>{formatNumberFa(collection._count.products)} قلم</small>
        ) : (
          <small>مجموعه</small>
        )}
      </Link>
    </div>
  );
}
