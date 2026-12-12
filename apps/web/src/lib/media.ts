import type { MediaKind } from "@magic-cottage/shared";

export type { MediaKind };

export type MediaItem = {
  id: string;
  url: string;
  alt: string;
  kind: MediaKind;
  mimeType?: string | null;
  sortOrder?: number;
  width?: number;
  height?: number;
};

export type MediaListing = {
  type: "product" | "collection" | "shelf" | "article";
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

export function coverMedia(
  input: { media?: MediaItem[]; images?: MediaItem[]; imageUrl?: string | null } | MediaItem[] | null | undefined,
): MediaItem | null {
  const items = Array.isArray(input) ? input : listingMedia(input);
  if (items[0]) return items[0];
  const url = Array.isArray(input) ? null : input?.imageUrl;
  if (!url) return null;
  return { id: url, url, alt: "", kind: "IMAGE" };
}

export function coverUrl(input: { media?: MediaItem[]; images?: MediaItem[]; imageUrl?: string | null } | MediaItem[] | null | undefined): string | null {
  const items = Array.isArray(input) ? input : listingMedia(input);
  const image = items.find((item) => item.kind !== "VIDEO")?.url ?? null;
  if (image) return image;
  return Array.isArray(input) ? null : (input?.imageUrl ?? null);
}

/** Helps browsers paint a still from the first frame of a video. */
export function videoPreviewSrc(url: string) {
  return url.includes("#") ? url : `${url}#t=0.1`;
}
