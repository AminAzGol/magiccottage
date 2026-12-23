import { encodeSitePath } from "@magic-cottage/shared";
import type { Metadata } from "next";
import { canonicalSiteOrigin } from "./site-redirect";

export function googleSiteVerification(): string | undefined {
  const token = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  if (!token || /[<>"']/.test(token)) return undefined;
  return token;
}

export function siteUrl(): string {
  return canonicalSiteOrigin();
}

export function canonicalUrl(path: string): string {
  return `${siteUrl()}${encodeSitePath(path)}`;
}

export function canonicalMetadata(path: string): Metadata {
  const canonical = canonicalUrl(path);
  return {
    alternates: { canonical },
    openGraph: { url: canonical },
  };
}
