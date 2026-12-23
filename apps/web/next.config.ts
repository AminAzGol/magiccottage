import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";

const shared = path.resolve(process.cwd(), "../../packages/shared/src/index.ts");

function parseEnvFile(filePath: string, name: string) {
  try {
    const text = readFileSync(filePath, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      if (trimmed.slice(0, eq).trim() !== name) continue;
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      return value;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function envValue(name: string) {
  return (
    parseEnvFile(path.resolve(process.cwd(), ".env"), name) ??
    parseEnvFile(path.resolve(process.cwd(), "../api/.env"), name) ??
    process.env[name]
  );
}

const api = (envValue("API_ORIGIN") || "http://localhost:3000").replace(/\/$/, "");
const uploads = (envValue("UPLOADS_ORIGIN") || api).replace(/\/$/, "");

type ImageRemotePattern = {
  protocol: "http" | "https";
  hostname: string;
  port?: string;
  pathname: string;
};

const UPLOADS_PATH = "/uploads/**";
// Virtual-hosted buckets use /uploads/<file>. Path-style endpoints use /<bucket>/uploads/<file>.
const STORAGE_PATHS = [UPLOADS_PATH, "/*/uploads/**"] as const;

function joinPatternPath(originPath: string, pathname: string) {
  const prefix = originPath.replace(/\/$/, "");
  if (!prefix || prefix === "/") return pathname;
  return `${prefix}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

function originRemotePattern(origin: string, pathname: string): ImageRemotePattern | null {
  try {
    const url = new URL(origin);
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return null;
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return {
      protocol: url.protocol === "https:" ? "https" : "http",
      hostname: url.hostname,
      ...(url.port ? { port: url.port } : {}),
      pathname: joinPatternPath(url.pathname, pathname),
    };
  } catch {
    return null;
  }
}

function httpsHost(hostname: string, pathnames: readonly string[]): ImageRemotePattern[] {
  return pathnames.map((pathname) => ({ protocol: "https", hostname, pathname }));
}

function safeBucket(bucket: string) {
  return /^[a-z0-9][a-z0-9.-]*[a-z0-9]$/i.test(bucket) && !bucket.includes("..") && !bucket.includes("*");
}

function configuredStoragePatterns(): Array<ImageRemotePattern | null> {
  const patterns: Array<ImageRemotePattern | null> = [];
  const publicUrl = (envValue("S3_PUBLIC_URL") || "").replace(/\/$/, "");
  if (publicUrl) patterns.push(originRemotePattern(publicUrl, UPLOADS_PATH));

  const endpoint = (envValue("S3_ENDPOINT") || "").replace(/\/$/, "");
  const bucket = envValue("S3_BUCKET") || "";
  if (!endpoint || !safeBucket(bucket)) return patterns;
  try {
    const url = new URL(endpoint);
    patterns.push(originRemotePattern(`${url.protocol}//${bucket}.${url.host}`, UPLOADS_PATH));
    patterns.push(originRemotePattern(endpoint, `/${bucket}/uploads/**`));
  } catch {
    return patterns;
  }
  return patterns;
}

function dedupePatterns(patterns: Array<ImageRemotePattern | null | undefined>) {
  const seen = new Set<string>();
  const result: ImageRemotePattern[] = [];
  for (const pattern of patterns) {
    if (!pattern) continue;
    const key = `${pattern.protocol}|${pattern.hostname}|${pattern.port ?? ""}|${pattern.pathname}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(pattern);
  }
  return result;
}

// Shop and API hosts that may serve /uploads when media is not on S3 yet.
// Staging site: NEXT_PUBLIC_SITE_URL=https://staging.magiccottage.ir
const APP_MEDIA_HOSTS = [
  "api.magiccottage.ir",
  "api-staging.magiccottage.ir",
  "magiccotage.ir",
  "www.magiccotage.ir",
  "magiccottage.ir",
  "www.magiccottage.ir",
  "staging.magiccottage.ir",
];

const remotePatterns = dedupePatterns([
  originRemotePattern(uploads, UPLOADS_PATH),
  originRemotePattern(api, UPLOADS_PATH),
  ...configuredStoragePatterns(),
  // Hardcoded so production still allows media when the web container has no S3_* env.
  // next start reads this file at runtime; the Docker runner must copy it.
  ...httpsHost("mc-media.s3.ir-thr-at1.arvanstorage.ir", [UPLOADS_PATH]),
  ...httpsHost("s3.ir-thr-at1.arvanstorage.ir", STORAGE_PATHS),
  ...httpsHost("**.arvanstorage.ir", STORAGE_PATHS),
  ...httpsHost("**.arvanstorage.com", STORAGE_PATHS),
  ...APP_MEDIA_HOSTS.flatMap((hostname) => httpsHost(hostname, [UPLOADS_PATH])),
]);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  transpilePackages: ["@magic-cottage/shared"],
  async redirects() {
    const site = (envValue("NEXT_PUBLIC_SITE_URL") || "https://magiccotage.ir").replace(/\/$/, "");
    let origin: URL;
    try {
      origin = new URL(site);
    } catch {
      return [];
    }
    // Staging and local builds must not emit production host redirects.
    if (origin.hostname !== "magiccotage.ir") return [];
    const destination = `${origin.origin}/:path*`;
    const hosts = ["www.magiccotage.ir", "magiccottage.ir", "www.magiccottage.ir"];
    return hosts.map((host) => ({
      source: "/:path*",
      has: [{ type: "host" as const, value: host }],
      destination,
      statusCode: 301 as const,
    }));
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 80],
    minimumCacheTTL: 60 * 60 * 24 * 7,
    localPatterns: [
      { pathname: "/uploads/**" },
      { pathname: "/hero-cottage.webp" },
      { pathname: "/hero-kitchen.jpg" },
      { pathname: "/hero-burrow.jpg" },
      { pathname: "/hero-library.jpg" },
      { pathname: "/stump.webp" },
    ],
    ...(remotePatterns.length ? { remotePatterns } : {}),
  },
  async headers() {
    return [
      {
        source: "/uploads/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        source: "/hero-cottage.webp",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        source: "/stump.webp",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        source: "/torob_api/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  async rewrites() {
    const apiOrigin = (envValue("API_ORIGIN") || "http://localhost:3000").replace(/\/$/, "");
    const uploadsOrigin = (envValue("UPLOADS_ORIGIN") || apiOrigin).replace(/\/$/, "");
    // beforeFiles so the unmatched-path catch-all cannot swallow API, OAuth, or uploads.
    return {
      beforeFiles: [
        { source: "/api/:path*", destination: `${apiOrigin}/api/:path*` },
        { source: "/oauth/:path*", destination: `${apiOrigin}/oauth/:path*` },
        { source: "/.well-known/oauth-authorization-server", destination: `${apiOrigin}/.well-known/oauth-authorization-server` },
        { source: "/.well-known/oauth-protected-resource", destination: `${apiOrigin}/.well-known/oauth-protected-resource` },
        { source: "/.well-known/oauth-protected-resource/:path*", destination: `${apiOrigin}/.well-known/oauth-protected-resource/:path*` },
        { source: "/mcp", destination: `${apiOrigin}/mcp` },
        { source: "/torob_api/:path*", destination: `${apiOrigin}/torob_api/:path*` },
        { source: "/uploads/:path*", destination: `${uploadsOrigin}/uploads/:path*` },
      ],
    };
  },
  turbopack: {
    resolveAlias: {
      "@magic-cottage/shared": "../../packages/shared/src/index.ts",
    },
  },
  webpack: (config) => {
    config.resolve.alias["@magic-cottage/shared"] = shared;
    return config;
  },
};

export default nextConfig;
