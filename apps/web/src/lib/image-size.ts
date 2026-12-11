import type { ArticleDetail } from "./types";
import type { MediaItem } from "./media";

const cache = new Map<string, { width: number; height: number } | null>();

function absoluteMediaUrl(url: string) {
  if (/^https?:\/\//i.test(url)) return url;
  if (!url.startsWith("/")) return null;
  const origin = (process.env.UPLOADS_ORIGIN || process.env.API_ORIGIN || "http://localhost:3000").replace(/\/$/, "");
  return `${origin}${url}`;
}

function readU32BE(bytes: Uint8Array, offset: number) {
  return (bytes[offset]! << 24) | (bytes[offset + 1]! << 16) | (bytes[offset + 2]! << 8) | bytes[offset + 3]!;
}

function readU32LE(bytes: Uint8Array, offset: number) {
  return bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16) | (bytes[offset + 3]! << 24);
}

function readU16BE(bytes: Uint8Array, offset: number) {
  return (bytes[offset]! << 8) | bytes[offset + 1]!;
}

function readU16LE(bytes: Uint8Array, offset: number) {
  return bytes[offset]! | (bytes[offset + 1]! << 8);
}

function readU24LE(bytes: Uint8Array, offset: number) {
  return bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16);
}

/** Reads intrinsic pixel size from a PNG, GIF, JPEG, or WebP header. */
export function parseImageSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const width = readU32BE(bytes, 16);
    const height = readU32BE(bytes, 20);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (bytes.length >= 10 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    const width = readU16LE(bytes, 6);
    const height = readU16LE(bytes, 8);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = bytes[offset + 1]!;
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const height = readU16BE(bytes, offset + 5);
        const width = readU16BE(bytes, offset + 7);
        return width > 0 && height > 0 ? { width, height } : null;
      }
      if (marker === 0xd8 || marker === 0xd9) {
        offset += 2;
        continue;
      }
      const length = readU16BE(bytes, offset + 2);
      if (length < 2) return null;
      offset += 2 + length;
    }
    return null;
  }

  if (
    bytes.length >= 16 &&
    String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!) === "RIFF" &&
    String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!) === "WEBP"
  ) {
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const tag = String.fromCharCode(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!, bytes[offset + 3]!);
      const size = readU32LE(bytes, offset + 4);
      const data = offset + 8;
      if (tag === "VP8X" && data + 10 <= bytes.length) {
        const width = 1 + readU24LE(bytes, data + 4);
        const height = 1 + readU24LE(bytes, data + 7);
        return width > 0 && height > 0 ? { width, height } : null;
      }
      if (tag === "VP8 " && data + 10 <= bytes.length && bytes[data + 3] === 0x9d && bytes[data + 4] === 0x01 && bytes[data + 5] === 0x2a) {
        const width = readU16LE(bytes, data + 6) & 0x3fff;
        const height = readU16LE(bytes, data + 8) & 0x3fff;
        return width > 0 && height > 0 ? { width, height } : null;
      }
      if (tag === "VP8L" && data + 5 <= bytes.length && bytes[data] === 0x2f) {
        const bits = readU32LE(bytes, data + 1);
        const width = (bits & 0x3fff) + 1;
        const height = ((bits >> 14) & 0x3fff) + 1;
        return { width, height };
      }
      const padded = size + (size % 2);
      if (padded <= 0) return null;
      offset = data + padded;
    }
  }

  return null;
}

async function readHeader(url: string) {
  const response = await fetch(url, {
    headers: { Range: "bytes=0-65535" },
    signal: AbortSignal.timeout(2000),
    cache: "force-cache",
  });
  if (!response.ok && response.status !== 206) return null;
  const reader = response.body?.getReader();
  if (!reader) return parseImageSize(new Uint8Array(await response.arrayBuffer()));
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < 65536) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.length;
    if (total >= 65536) {
      await reader.cancel().catch(() => undefined);
      break;
    }
  }
  const bytes = new Uint8Array(Math.min(total, 65536));
  let offset = 0;
  for (const chunk of chunks) {
    if (offset >= bytes.length) break;
    const slice = chunk.subarray(0, bytes.length - offset);
    bytes.set(slice, offset);
    offset += slice.length;
  }
  return parseImageSize(bytes);
}

async function sizeForUrl(url: string) {
  if (cache.has(url)) return cache.get(url) ?? null;
  const absolute = absoluteMediaUrl(url);
  if (!absolute) {
    cache.set(url, null);
    return null;
  }
  try {
    const size = await readHeader(absolute);
    cache.set(url, size);
    return size;
  } catch {
    cache.set(url, null);
    return null;
  }
}

function applySize(item: MediaItem, size: { width: number; height: number } | null) {
  if (!size || item.kind === "VIDEO") return;
  item.width = size.width;
  item.height = size.height;
}

/** Fills width/height on article images so the browser can reserve their boxes. */
export async function attachArticleImageSizes(article: ArticleDetail) {
  const items: MediaItem[] = [];
  if (article.cover) items.push(article.cover);
  for (const item of article.media ?? []) items.push(item);
  for (const item of article.library ?? []) items.push(item);
  for (const section of article.sections) {
    if (section.media) items.push(section.media);
  }
  const images = items.filter((item) => item.kind !== "VIDEO" && item.url && !(item.width && item.height));
  await Promise.all(
    images.map(async (item) => {
      applySize(item, await sizeForUrl(item.url));
    }),
  );
  return article;
}
