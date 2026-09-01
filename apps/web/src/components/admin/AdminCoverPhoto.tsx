"use client";

import { useState } from "react";
import { MEDIA_KIND_LABELS } from "@magic-cottage/shared";
import { ShopImage } from "../ShopImage";
import { StoryPlayer, VideoPoster } from "../MediaGallery";
import { coverMedia, type MediaItem } from "../../lib/media";

export function AdminCoverPhoto({
  listing,
  name,
}: {
  listing: { media?: MediaItem[]; images?: MediaItem[]; imageUrl?: string | null };
  name: string;
}) {
  const cover = coverMedia(listing);
  const [story, setStory] = useState<MediaItem | null>(null);

  if (!cover) {
    return (
      <div className="admin-card-photo is-empty" aria-hidden="true">
        {name.slice(0, 1)}
      </div>
    );
  }

  if (cover.kind === "VIDEO") {
    return (
      <>
        <button
          type="button"
          className="admin-card-photo"
          onClick={() => setStory(cover)}
          aria-label={`پخش ویدیو ${name}`}
        >
          <VideoPoster item={cover} />
          <span className="admin-media-kind">{MEDIA_KIND_LABELS.VIDEO}</span>
        </button>
        {story ? <StoryPlayer item={story} alt={name} onClose={() => setStory(null)} /> : null}
      </>
    );
  }

  return (
    <div className="admin-card-photo">
      <ShopImage src={cover.url} alt={name} sizes="(max-width: 720px) 100vw, 360px" />
    </div>
  );
}
