import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import path from "node:path";

const shared = path.resolve(process.cwd(), "../../packages/shared/src/index.ts");

function envValue(name: string) {
  if (process.env[name]) return process.env[name];
  try {
    const text = readFileSync(path.resolve(process.cwd(), "../api/.env"), "utf8");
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

const api = (envValue("API_ORIGIN") || "http://localhost:3000").replace(/\/$/, "");
const uploads = (envValue("UPLOADS_ORIGIN") || api).replace(/\/$/, "");

function uploadsRemotePattern() {
  try {
    const url = new URL(uploads);
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return null;
    return {
      protocol: (url.protocol === "https:" ? "https" : "http") as "http" | "https",
      hostname: url.hostname,
      ...(url.port ? { port: url.port } : {}),
      pathname: "/uploads/**",
    };
  } catch {
    return null;
  }
}

const remoteUploads = uploadsRemotePattern();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  transpilePackages: ["@magic-cottage/shared"],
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
    ...(remoteUploads ? { remotePatterns: [remoteUploads] } : {}),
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
    ];
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${api}/api/:path*` },
      { source: "/uploads/:path*", destination: `${uploads}/uploads/:path*` },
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
