import type { MediaKind } from "@magic-cottage/shared";

export type { MediaKind };

export type MediaItem = {
  id: string;
  url: string;
  alt: string;
  kind: MediaKind;
  mimeType?: string | null;
  sortOrder?: number;
};

export type MediaListing = {
  type: "product" | "collection" | "shelf";
  id: string;
  name: string;
  slug: string;
};

export type LibraryMedia = MediaItem & {
  createdAt: string;
  listings: MediaListing[];
};

export function listingMedia(input: { media?: MediaItem[]; images?: MediaItem[] } | null | undefined): MediaItem[] {
  if (input?.media?.length) return input.media;
  return input?.images ?? [];
}

export function coverUrl(input: { media?: MediaItem[]; images?: MediaItem[]; imageUrl?: string | null } | MediaItem[] | null | undefined): string | null {
  const items = Array.isArray(input) ? input : listingMedia(input);
  const image = items.find((item) => item.kind !== "VIDEO")?.url ?? null;
  if (image) return image;
  return Array.isArray(input) ? null : (input?.imageUrl ?? null);
}
