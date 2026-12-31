/** Production storefront origin. One `t` in magiccotage; API hosts keep two `t`s. */
export const PRODUCTION_SITE_ORIGIN = "https://magiccotage.ir";

export const PRODUCTION_HOST_ALIASES = [
  "magiccotage.ir",
  "www.magiccotage.ir",
  "magiccottage.ir",
  "www.magiccottage.ir",
] as const;

const PRODUCTION_HOST_SET = new Set<string>(PRODUCTION_HOST_ALIASES);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "0.0.0.0"]);

const PASSTHROUGH_PREFIXES = [
  "/_next/",
  "/api/",
  "/oauth/",
  "/.well-known/",
  "/torob_api/",
  "/uploads/",
] as const;

const PASSTHROUGH_EXACT = new Set([
  "/_next",
  "/api",
  "/oauth",
  "/mcp",
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
  "/.well-known",
  "/torob_api",
]);

export type HeaderReader = {
  get(name: string): string | null;
};

export function canonicalSiteOrigin(raw = process.env.NEXT_PUBLIC_SITE_URL): string {
  const value = raw?.trim().replace(/\/$/, "");
  if (!value) return PRODUCTION_SITE_ORIGIN;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return PRODUCTION_SITE_ORIGIN;
    return url.origin;
  } catch {
    return PRODUCTION_SITE_ORIGIN;
  }
}

export function normalizeHost(value: string | null | undefined): string {
  if (!value) return "";
  let host = value.split(",")[0]?.trim().toLowerCase() ?? "";
  if (!host) return "";
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    host = end >= 0 ? host.slice(1, end) : host.slice(1);
  } else if (host.includes(":") && host.indexOf(":") === host.lastIndexOf(":")) {
    host = host.replace(/:\d+$/, "");
  }
  return host.replace(/\.$/, "");
}

export function requestHostname(headers: HeaderReader, fallbackHost = ""): string {
  return normalizeHost(headers.get("x-forwarded-host") || headers.get("host") || fallbackHost);
}

function firstForwardedProto(headers: HeaderReader): "http" | "https" | null {
  const forwarded = headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwarded === "http" || forwarded === "https") return forwarded;
  return null;
}

function cfVisitorProto(headers: HeaderReader): "http" | "https" | null {
  const raw = headers.get("cf-visitor");
  if (!raw) return null;
  try {
    const scheme = (JSON.parse(raw) as { scheme?: string }).scheme?.toLowerCase();
    if (scheme === "http" || scheme === "https") return scheme;
  } catch {
    const match = raw.match(/"scheme"\s*:\s*"(https?)"/i);
    const scheme = match?.[1]?.toLowerCase();
    if (scheme === "http" || scheme === "https") return scheme;
  }
  return null;
}

function forwardedHeaderProto(headers: HeaderReader): "http" | "https" | null {
  const raw = headers.get("forwarded");
  if (!raw) return null;
  const match = raw.match(/(?:^|[;,\s])proto=(https?)/i);
  const scheme = match?.[1]?.toLowerCase();
  if (scheme === "http" || scheme === "https") return scheme;
  return null;
}

/**
 * Client-facing protocol. Prefer reverse-proxy headers so an HTTPS request that
 * reaches the container over internal HTTP is not redirected in a loop.
 */
export function requestProtocol(headers: HeaderReader, nextProtocol = "http:"): "http" | "https" {
  const fromProxy = firstForwardedProto(headers) ?? cfVisitorProto(headers) ?? forwardedHeaderProto(headers);
  if (fromProxy) return fromProxy;
  if (headers.get("x-forwarded-ssl")?.toLowerCase() === "on") return "https";
  if (headers.get("front-end-https")?.toLowerCase() === "on") return "https";
  return nextProtocol.replace(/:$/, "") === "https" ? "https" : "http";
}

export function isLocalHost(host: string): boolean {
  return LOCAL_HOSTS.has(normalizeHost(host));
}

export function isStagingHost(host: string): boolean {
  return normalizeHost(host) === "staging.magiccottage.ir";
}

export function isProductionHostAlias(host: string): boolean {
  return PRODUCTION_HOST_SET.has(normalizeHost(host));
}

export function isPassthroughPath(pathname: string): boolean {
  const path = pathname.split("?")[0] || "/";
  if (PASSTHROUGH_EXACT.has(path)) return true;
  return PASSTHROUGH_PREFIXES.some((prefix) => path.startsWith(prefix));
}

export function canonicalHostRedirectUrl(input: {
  host: string;
  protocol: "http" | "https";
  pathname: string;
  search?: string;
  siteOrigin?: string;
}): string | null {
  const host = normalizeHost(input.host);
  if (!host || isLocalHost(host) || isStagingHost(host)) return null;
  if (!isProductionHostAlias(host)) return null;

  const origin = canonicalSiteOrigin(input.siteOrigin ?? process.env.NEXT_PUBLIC_SITE_URL);
  let canonical: URL;
  try {
    canonical = new URL(origin);
  } catch {
    return null;
  }

  // Staging/local deploys must never bounce a request onto the production host.
  if (isLocalHost(canonical.hostname) || isStagingHost(canonical.hostname)) return null;
  if (!isProductionHostAlias(canonical.hostname) && canonical.hostname !== "magiccotage.ir") return null;

  const canonicalHost = normalizeHost(canonical.hostname);
  const canonicalProto = canonical.protocol === "http:" ? "http" : "https";
  if (host === canonicalHost && input.protocol === canonicalProto) return null;

  const pathname = input.pathname || "/";
  const search = input.search && input.search !== "?" ? input.search : "";
  return `${canonical.origin}${pathname}${search}`;
}
