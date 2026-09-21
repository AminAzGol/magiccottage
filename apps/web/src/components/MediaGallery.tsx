"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon, PlayIcon } from "./Icons";
import { ShopImage } from "./ShopImage";
import { videoPreviewSrc, type MediaItem } from "../lib/media";

function useBodyLock(onClose: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, []);
}

export function VideoPoster({
  item,
  className,
  onPlay,
  label = "پخش ویدیو",
}: {
  item: MediaItem;
  className?: string;
  onPlay?: () => void;
  label?: string;
}) {
  const classNames = `media-video${className ? ` ${className}` : ""}`;
  const body = (
    <>
      <video src={videoPreviewSrc(item.url)} muted playsInline preload="metadata" aria-hidden="true" />
      <span className="media-play" aria-hidden="true">
        <PlayIcon />
      </span>
    </>
  );
  if (onPlay) {
    return (
      <button type="button" className={classNames} onClick={onPlay} aria-label={label}>
        {body}
      </button>
    );
  }
  return <div className={classNames}>{body}</div>;
}

function StoryVideo({ item }: { item: MediaItem }) {
  const ref = useRef<HTMLVideoElement>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const play = () => {
      void node.play().catch(() => {
        node.muted = true;
        void node.play().catch(() => undefined);
      });
    };
    if (node.readyState >= 2) play();
    else node.addEventListener("canplay", play, { once: true });
    return () => {
      node.pause();
      node.removeEventListener("canplay", play);
    };
  }, [item.url]);

  return <video ref={ref} src={item.url} playsInline controls autoPlay preload="auto" />;
}

export function MediaFrame({
  item,
  alt,
  sizes,
  priority,
  className,
  onOpen,
}: {
  item: MediaItem;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  onOpen?: () => void;
}) {
  if (item.kind === "VIDEO") {
    return <VideoPoster item={item} className={className} onPlay={onOpen} label="پخش ویدیو" />;
  }
  const image = (
    <ShopImage src={item.url} alt={item.alt || alt} sizes={sizes} priority={priority} className={className} />
  );
  if (!onOpen) return image;
  return (
    <button type="button" className="media-image-btn" onClick={onOpen} aria-label="نمایش تصویر در اندازه کامل">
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
  const isStory = current?.kind === "VIDEO";
  useBodyLock(onClose);

  useEffect(() => {
    if (items.length < 2) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") onIndex((index + 1) % items.length);
      if (event.key === "ArrowRight") onIndex((index - 1 + items.length) % items.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, items.length, onIndex]);

  if (!current) return null;

  const dialog = (
    <div
      className={`media-lightbox${isStory ? " is-story" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={isStory ? "پخش ویدیو" : "نمایش رسانه"}
    >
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
      <div className={`media-lightbox-stage${isStory ? " is-story" : ""}`}>
        {isStory ? <StoryVideo item={current} /> : <img src={current.url} alt={current.alt || alt} />}
      </div>
    </div>
  );

  return typeof document === "undefined" ? dialog : createPortal(dialog, document.body);
}

export function StoryPlayer({ item, alt, onClose }: { item: MediaItem; alt?: string; onClose: () => void }) {
  return <MediaLightbox items={[item]} index={0} alt={alt ?? ""} onClose={onClose} onIndex={() => undefined} />;
}

export function MediaCarousel({
  items,
  alt,
  sizes,
  priority,
  className,
  showDots = true,
  index: indexProp,
  onIndex,
}: {
  items: MediaItem[];
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  showDots?: boolean;
  index?: number;
  onIndex?: (index: number) => void;
}) {
  const [uncontrolledIndex, setUncontrolledIndex] = useState(indexProp ?? 0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const startX = useRef<number | null>(null);
  const delta = useRef(0);
  const swiped = useRef(false);
  const index = indexProp ?? uncontrolledIndex;
  const current = items[index];

  function go(next: number) {
    if (items.length < 2) return;
    const wrapped = (next + items.length) % items.length;
    onIndex?.(wrapped);
    if (indexProp == null) setUncontrolledIndex(wrapped);
  }

  if (!current) {
    return (
      <span className="tile-art-empty" aria-hidden="true">
        ✦
      </span>
    );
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
          onOpen={() => {
            if (swiped.current) return;
            setLightbox(index);
          }}
        />
        {showDots && items.length > 1 ? (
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
