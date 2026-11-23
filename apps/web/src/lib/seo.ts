import { encodeSitePath } from "@magic-cottage/shared";
import type { Metadata } from "next";

export function googleSiteVerification(): string | undefined {
  const token = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  if (!token || /[<>"']/.test(token)) return undefined;
  return token;
}

export function siteUrl(): string | undefined {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}
export function canonicalMetadata(path: string): Metadata {
  return {
    alternates: { canonical: `https://magiccotage.ir${encodeSitePath(path)}` },
  };
}

