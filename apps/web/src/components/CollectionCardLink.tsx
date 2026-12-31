import Link from "next/link";
import { encodeSitePath, formatNumberFa } from "@magic-cottage/shared";
import { ShopImage } from "./ShopImage";
import { VideoPoster } from "./MediaGallery";
import { TileCorners } from "./Icons";
import { coverMedia, type MediaItem } from "../lib/media";

type CardListing = {
  id?: string;
  slug: string;
  name: string;
  media?: MediaItem[];
  images?: MediaItem[];
  imageUrl?: string | null;
  discountPercent?: number | null;
  _count?: { products: number };
};

function cardMeta(collection: CardListing, kicker?: string) {
  if (collection._count) return `${formatNumberFa(collection._count.products)} قلم`;
  return kicker ?? "مجموعه";
}

function CardCover({ collection, sizes }: { collection: CardListing; sizes: string }) {
  const cover = coverMedia(collection);
  if (cover?.kind === "VIDEO") return <VideoPoster item={cover} />;
  return <ShopImage src={cover?.url || "/hero-kitchen.jpg"} alt="" sizes={sizes} />;
}

export function CollectionCardLink({
  collection,
  href,
  kicker,
  sizes = "(min-width: 1024px) 370px, (min-width: 600px) 31vw, 50vw",
}: {
  collection: CardListing;
  href?: string;
  kicker?: string;
  sizes?: string;
}) {
  const dest = encodeSitePath(href ?? `/collection/${collection.slug}`);

  return (
    <Link href={dest} className="collection-card">
      <span className="collection-card-art">
        <CardCover collection={collection} sizes={sizes} />
        <TileCorners />
        {collection.discountPercent ? (
          <span className="tile-badges">
            <span className="tile-badge">{formatNumberFa(collection.discountPercent)}٪ تخفیف</span>
          </span>
        ) : null}
      </span>
      <span className="collection-label">
        <span className="collection-label-text">
          <strong>{collection.name}</strong>
          <small>{cardMeta(collection, kicker)}</small>
        </span>
      </span>
    </Link>
  );
}
