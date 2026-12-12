import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { before, describe, test } from "node:test";
import { createRequire } from "node:module";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);
const { matchRemotePattern } = require("next/dist/shared/lib/match-remote-pattern.js") as {
  matchRemotePattern: (
    pattern: { protocol?: string; hostname: string; pathname?: string; port?: string },
    url: URL,
  ) => boolean;
};

type RemotePattern = { protocol?: string; hostname: string; pathname?: string; port?: string };

let patterns: RemotePattern[] = [];
let qualities: number[] | undefined;

before(async () => {
  for (const key of ["S3_PUBLIC_URL", "S3_ENDPOINT", "S3_BUCKET", "API_ORIGIN", "UPLOADS_ORIGIN"]) {
    delete process.env[key];
  }
  const imported = (await import("../../web/next.config.ts")) as { default: NextConfig };
  patterns = imported.default.images?.remotePatterns ?? [];
  qualities = imported.default.images?.qualities;
});

function allowed(href: string) {
  const url = new URL(href);
  return patterns.some((pattern) => matchRemotePattern(pattern, url));
}

describe("next/image remote media hosts", () => {
  test("allows the production Arvan bucket and the other media hosts", () => {
    const urls = [
      "https://mc-media.s3.ir-thr-at1.arvanstorage.ir/uploads/7b56fbbd-f69c-4ede-9266-bcbff97a5500.webp",
      "https://s3.ir-thr-at1.arvanstorage.ir/mc-media/uploads/7b56fbbd-f69c-4ede-9266-bcbff97a5500.webp",
      "https://other-bucket.s3.eu-west.arvanstorage.com/uploads/photo.webp",
      "https://api.magiccottage.ir/uploads/photo.webp",
      "https://api-staging.magiccottage.ir/uploads/photo.webp",
      "https://magiccotage.ir/uploads/photo.webp",
      "https://www.magiccotage.ir/uploads/photo.webp",
      "https://magiccottage.ir/uploads/photo.webp",
      "https://www.magiccottage.ir/uploads/photo.webp",
      "https://staging.magiccottage.ir/uploads/photo.webp",
    ];
    for (const href of urls) {
      assert.equal(allowed(href), true, href);
    }
  });

  test("rejects hosts and paths the optimizer should not fetch", () => {
    const urls = [
      "https://evil.example/uploads/photo.webp",
      "https://mc-media.s3.ir-thr-at1.arvanstorage.ir.evil.example/uploads/photo.webp",
      "https://not-arvanstorage.ir/uploads/photo.webp",
      "https://evil.magiccottage.ir/uploads/photo.webp",
      "https://mc-media.s3.ir-thr-at1.arvanstorage.ir/private/secret.webp",
      "https://s3.ir-thr-at1.arvanstorage.ir/mc-media/private/secret.webp",
      "https://api.magiccottage.ir/api/admin/media",
      "http://mc-media.s3.ir-thr-at1.arvanstorage.ir/uploads/photo.webp",
    ];
    for (const href of urls) {
      assert.equal(allowed(href), false, href);
    }
  });

  test("keeps quality 80, which production next/image requests", () => {
    assert.ok(qualities?.includes(80));
    assert.ok(qualities?.includes(75));
  });

  test("ships next.config.ts in the web runtime image", () => {
    const dockerfile = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/Dockerfile"), "utf8");
    assert.match(dockerfile, /COPY --from=build \/app\/apps\/web\/next\.config\.ts \.\/apps\/web\/next\.config\.ts/);
  });
});
