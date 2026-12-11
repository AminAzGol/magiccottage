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

function s3PublicOrigin() {
  const publicUrl = (envValue("S3_PUBLIC_URL") || "").replace(/\/$/, "");
  if (publicUrl) return publicUrl;
  const endpoint = (envValue("S3_ENDPOINT") || "").replace(/\/$/, "");
  const bucket = envValue("S3_BUCKET") || "";
  if (!endpoint || !bucket) return "";
  try {
    const url = new URL(endpoint);
    return `${url.protocol}//${bucket}.${url.host}`;
  } catch {
    return "";
  }
}

function originRemotePattern(origin: string, pathname: string) {
  try {
    const url = new URL(origin);
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return null;
    return {
      protocol: (url.protocol === "https:" ? "https" : "http") as "http" | "https",
      hostname: url.hostname,
      ...(url.port ? { port: url.port } : {}),
      pathname,
    };
  } catch {
    return null;
  }
}

const remotePatterns = [
  originRemotePattern(uploads, "/uploads/**"),
  originRemotePattern(s3PublicOrigin(), "/**"),
  // Product media lives on Arvan even when the web service has no S3_* env at build time.
  // Without this, next/image returns 400 "url parameter is not allowed".
  {
    protocol: "https" as const,
    hostname: "**.arvanstorage.ir",
    pathname: "/**",
  },
  {
    protocol: "https" as const,
    hostname: "s3.ir-thr-at1.arvanstorage.ir",
    pathname: "/**",
  },
].filter((pattern): pattern is NonNullable<typeof pattern> => Boolean(pattern));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  transpilePackages: ["@magic-cottage/shared"],
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "(?:www\\.)?magiccottage\\.ir" }],
        destination: "https://magiccotage.ir/:path*",
        permanent: true,
      },
    ];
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
    return [
      { source: "/api/:path*", destination: `${apiOrigin}/api/:path*` },
      { source: "/oauth/:path*", destination: `${apiOrigin}/oauth/:path*` },
      { source: "/.well-known/oauth-authorization-server", destination: `${apiOrigin}/.well-known/oauth-authorization-server` },
      { source: "/.well-known/oauth-protected-resource", destination: `${apiOrigin}/.well-known/oauth-protected-resource` },
      { source: "/.well-known/oauth-protected-resource/:path*", destination: `${apiOrigin}/.well-known/oauth-protected-resource/:path*` },
      { source: "/mcp", destination: `${apiOrigin}/mcp` },
      { source: "/torob_api/:path*", destination: `${apiOrigin}/torob_api/:path*` },
      { source: "/uploads/:path*", destination: `${uploadsOrigin}/uploads/:path*` },
    ];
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
