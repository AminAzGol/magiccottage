"use client";

import { useEffect, useRef, useState } from "react";
import { CloseIcon, PlayIcon } from "./Icons";
import { ShopImage } from "./ShopImage";
import type { MediaItem } from "../lib/media";

function VideoSlide({
  item,
  active = true,
  className,
}: {
  item: MediaItem;
  active?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (active) return;
    const node = ref.current;
    if (!node) return;
    node.pause();
    node.currentTime = 0;
    setPlaying(false);
  }, [active]);

  return (
    <div className={`media-video${className ? ` ${className}` : ""}`}>
      <video
        ref={ref}
        src={item.url}
        playsInline
        preload="metadata"
        controls={playing}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      {playing ? null : (
        <button
          type="button"
          className="media-play"
          aria-label="پخش ویدیو"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void ref.current?.play();
          }}
        >
          <PlayIcon />
        </button>
      )}
    </div>
  );
}

export function MediaFrame({
  item,
  alt,
  sizes,
  priority,
  className,
  active = true,
  onImageClick,
}: {
  item: MediaItem;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  active?: boolean;
  onImageClick?: () => void;
}) {
  if (item.kind === "VIDEO") {
    return <VideoSlide item={item} active={active} className={className} />;
  }
  const image = (
    <ShopImage src={item.url} alt={item.alt || alt} sizes={sizes} priority={priority} className={className} />
  );
  if (!onImageClick) return image;
  return (
    <button type="button" className="media-image-btn" onClick={onImageClick} aria-label="نمایش تصویر در اندازه کامل">
      {image}
    </button>
  );
}

export function MediaLightbox({
  items,
  index,
  alt,
  onClose,
  onIndex,
}: {
  items: MediaItem[];
  index: number;
  alt: string;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const current = items[index];

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") onIndex((index + 1) % items.length);
      if (event.key === "ArrowRight") onIndex((index - 1 + items.length) % items.length);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [index, items.length, onClose, onIndex]);

  if (!current) return null;

  return (
    <div className="media-lightbox" role="dialog" aria-modal="true" aria-label="نمایش رسانه">
      <button type="button" className="media-lightbox-backdrop" aria-label="بستن" onClick={onClose} />
      <button type="button" className="media-lightbox-close" aria-label="بستن" onClick={onClose}>
        <CloseIcon />
      </button>
      {items.length > 1 ? (
        <>
          <button
            type="button"
            className="media-lightbox-nav is-next"
            aria-label="بعدی"
            onClick={() => onIndex((index + 1) % items.length)}
          >
            ‹
          </button>
          <button
            type="button"
            className="media-lightbox-nav is-prev"
            aria-label="قبلی"
            onClick={() => onIndex((index - 1 + items.length) % items.length)}
          >
            ›
          </button>
        </>
      ) : null}
      <div className="media-lightbox-stage">
        {current.kind === "VIDEO" ? (
          <VideoSlide item={current} />
        ) : (
          <img src={current.url} alt={current.alt || alt} />
        )}
      </div>
    </div>
  );
}

export function MediaCarousel({
  items,
  alt,
  sizes,
  priority,
  className,
}: {
  items: MediaItem[];
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const startX = useRef<number | null>(null);
  const delta = useRef(0);
  const swiped = useRef(false);
  const current = items[index];

  function go(next: number) {
    if (items.length < 2) return;
    setIndex((next + items.length) % items.length);
  }

  if (!current) {
    return <span className="tile-art-empty" aria-hidden="true">✦</span>;
  }

  return (
    <>
      <div
        className={`media-carousel${className ? ` ${className}` : ""}`}
        onPointerDown={(event) => {
          startX.current = event.clientX;
          delta.current = 0;
          swiped.current = false;
        }}
        onPointerMove={(event) => {
          if (startX.current == null) return;
          delta.current = event.clientX - startX.current;
        }}
        onPointerUp={() => {
          if (startX.current == null) return;
          if (Math.abs(delta.current) > 36 && items.length > 1) {
            swiped.current = true;
            go(index + (delta.current < 0 ? 1 : -1));
          }
          startX.current = null;
        }}
        onPointerCancel={() => {
          startX.current = null;
        }}
      >
        <MediaFrame
          item={current}
          alt={alt}
          sizes={sizes}
          priority={priority}
          active
          onImageClick={() => {
            if (swiped.current) return;
            setLightbox(index);
          }}
        />
        {items.length > 1 ? (
          <div className="media-dots" aria-hidden="true">
            {items.map((item, dot) => (
              <span key={item.id} className={dot === index ? "is-on" : ""} />
            ))}
          </div>
        ) : null}
      </div>
      {lightbox !== null ? (
        <MediaLightbox
          items={items}
          index={lightbox}
          alt={alt}
          onClose={() => setLightbox(null)}
          onIndex={setLightbox}
        />
      ) : null}
    </>
  );
}
