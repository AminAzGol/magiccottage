import Link from "next/link";
import { formatNumberFa } from "@magic-cottage/shared";
import { ShopImage } from "./ShopImage";
import { PromoBadge } from "./PromoBadge";
import type { CollectionCard } from "../lib/types";

const shelfArt: Record<string, string> = {
  tea: "/uploads/moon-library.webp",
  cocoa: "/uploads/midnight-cocoa.webp",
  vessels: "/uploads/rabbit-mug.webp",
  candles: "/uploads/tavern-hearth.webp",
  preserves: "/uploads/potion-sheet.webp",
  herbs: "/uploads/herb-kitchen.webp",
};

export function CollectionCardLink({
  collection,
  sizes = "(min-width: 1024px) 370px, (min-width: 600px) 31vw, 50vw",
}: {
  collection: CollectionCard;
  sizes?: string;
}) {
  const src = collection.imageUrl || shelfArt[collection.shelf.slug] || "/hero-kitchen.jpg";

  return (
    <Link href={`/collection/${collection.slug}`} className="collection-card">
      <ShopImage src={src} alt="" sizes={sizes} />
      <span className="collection-label">
        <strong>{collection.name}</strong>
        {collection.discountPercent ? (
          <PromoBadge promo={{ title: `${formatNumberFa(collection.discountPercent)}٪ تخفیف مجموعه` }} />
        ) : collection._count ? (
          <small>{formatNumberFa(collection._count.products)} قلم</small>
        ) : (
          <small>مجموعه</small>
        )}
      </span>
    </Link>
  );
}

export { shelfArt };
