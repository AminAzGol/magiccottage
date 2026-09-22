import { toLatinDigits } from "./format";

/**
 * Letters allowed after Arabic-keyboard variants are folded to Persian.
 * Hyphens are separators, not part of this class.
 */
const SLUG_LETTER =
  "a-z0-9\u0621\u0626-\u0628\u062a-\u063a\u0641\u0642\u0644-\u0648\u067e\u0686\u0698\u06a9\u06af\u06cc";

export const SLUG_PATTERN = new RegExp(`^[${SLUG_LETTER}]+(?:-[${SLUG_LETTER}]+)*$`);

const SLUG_DISALLOWED = new RegExp(`[^${SLUG_LETTER}]+`, "g");

/**
 * One canonical slug for storage and lookup.
 * Folds Arabic lookalikes (ك/ي) to Persian, turns spaces and ZWNJ into hyphens,
 * and keeps Latin lowercase so the same words cannot become two URLs.
 */
export function normalizeSlug(value: string): string {
  const folded = toLatinDigits(value)
    .normalize("NFC")
    .replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ك/g, "ک")
    .replace(/[يى]/g, "ی")
    .replace(/[ةۀ]/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .toLowerCase();

  return folded
    .replace(/[\s_\u00a0\u200b\u200c\u200d]+/g, "-")
    .replace(SLUG_DISALLOWED, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** UTF-8 percent-encoding for one path segment. Uppercase hex, idempotent (RFC 3986). */
export function encodePathSegment(segment: string): string {
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    decoded = segment;
  }
  return encodeURIComponent(decoded);
}

/** Encode each path segment. Leaves an already-correct Latin path unchanged. */
export function encodeSitePath(path: string): string {
  const hashAt = path.indexOf("#");
  const hash = hashAt >= 0 ? path.slice(hashAt) : "";
  const withoutHash = hashAt >= 0 ? path.slice(0, hashAt) : path;
  const queryAt = withoutHash.indexOf("?");
  const pathname = queryAt >= 0 ? withoutHash.slice(0, queryAt) : withoutHash;
  const query = queryAt >= 0 ? withoutHash.slice(queryAt + 1) : "";

  const encodedPath = pathname
    .split("/")
    .map((part) => (part ? encodePathSegment(part) : part))
    .join("/");

  if (!query) return `${encodedPath}${hash}`;
  const serialized = new URLSearchParams(query).toString();
  return serialized ? `${encodedPath}?${serialized}${hash}` : `${encodedPath}${hash}`;
}
