import type { NextConfig } from "next";
import path from "node:path";

const shared = path.resolve(process.cwd(), "../../packages/shared/src/index.ts");
const api = process.env.API_ORIGIN ?? "http://localhost:3000";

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
    ],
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
    ];
  },
  async redirects() {
    return [{ source: "/admin", destination: "/admin/products", permanent: false }];
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${api}/api/:path*` },
      { source: "/uploads/:path*", destination: `${api}/uploads/:path*` },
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
