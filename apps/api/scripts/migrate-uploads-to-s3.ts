import { config as loadEnv } from "dotenv";
import { existsSync } from "fs";
import { readFile } from "fs/promises";
import { extname, join } from "path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { isS3Url, putObject, s3Enabled, s3PublicUrl } from "../src/common/object-storage";
import { UPLOAD_DIR } from "../src/common/optimize-image";

loadEnv({ path: join(__dirname, "../.env") });

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL as string });
const prisma = new PrismaClient({ adapter });

function uploadsOrigin() {
  return (process.env.UPLOADS_ORIGIN ?? "").trim().replace(/\/$/, "");
}

function keyForStoredUrl(url: string) {
  try {
    const path = url.startsWith("http://") || url.startsWith("https://") ? new URL(url).pathname : url;
    const name = path.replace(/^\/uploads\//, "").replace(/^\//, "");
    if (!name || name.includes("..") || name.includes("/") || name.includes("\\")) return null;
    return `uploads/${name}`;
  } catch {
    return null;
  }
}

function contentTypeFor(key: string, headerType?: string | null) {
  if (headerType && headerType !== "application/octet-stream") return headerType;
  const ext = extname(key).toLowerCase();
  if (ext === ".webp") return "image/webp";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".gif") return "image/gif";
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".webm") return "video/webm";
  if (ext === ".mov") return "video/quicktime";
  return "application/octet-stream";
}

async function readLocal(url: string) {
  if (!url.startsWith("/uploads/")) return null;
  const name = url.slice("/uploads/".length);
  const path = join(UPLOAD_DIR, name);
  if (!existsSync(path)) return null;
  return readFile(path);
}

async function fetchRemote(url: string) {
  const origin = uploadsOrigin();
  const source =
    url.startsWith("http://") || url.startsWith("https://")
      ? url
      : origin
        ? `${origin}${url.startsWith("/") ? url : `/${url}`}`
        : null;
  if (!source) return null;
  const res = await fetch(source, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) return null;
  return {
    body: Buffer.from(await res.arrayBuffer()),
    contentType: res.headers.get("content-type"),
  };
}

async function loadFile(url: string) {
  const local = await readLocal(url);
  if (local) return { body: local, contentType: null as string | null };
  return fetchRemote(url);
}

async function rewriteUrls(oldUrl: string, newUrl: string) {
  const media = await prisma.media.updateMany({ where: { url: oldUrl }, data: { url: newUrl } });
  const pieces = await prisma.productPiece.updateMany({
    where: { imageUrl: oldUrl },
    data: { imageUrl: newUrl },
  });
  return { media: media.count, pieces: pieces.count };
}

async function main() {
  if (!s3Enabled()) {
    throw new Error("S3 env is missing. Set S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY, and S3_SECRET_KEY.");
  }

  const mediaRows = await prisma.media.findMany({ select: { id: true, url: true } });
  const pieceRows = await prisma.productPiece.findMany({
    where: { imageUrl: { not: null } },
    select: { imageUrl: true },
  });
  const urls = [...new Set([...mediaRows.map((row) => row.url), ...pieceRows.map((row) => row.imageUrl!).filter(Boolean)])];

  let migrated = 0;
  let skipped = 0;
  let failed = 0;

  for (const url of urls) {
    if (isS3Url(url)) {
      skipped += 1;
      continue;
    }
    const key = keyForStoredUrl(url);
    if (!key) {
      console.warn(`skip (bad path): ${url}`);
      skipped += 1;
      continue;
    }
    const file = await loadFile(url);
    if (!file) {
      console.error(`fail (download): ${url}`);
      failed += 1;
      continue;
    }
    const newUrl = s3PublicUrl(key);
    try {
      await putObject(key, file.body, contentTypeFor(key, file.contentType));
      const updated = await rewriteUrls(url, newUrl);
      migrated += 1;
      console.log(`ok ${url} -> ${newUrl} (media ${updated.media}, pieces ${updated.pieces})`);
    } catch (error) {
      failed += 1;
      console.error(`fail (upload/update): ${url}`, error);
    }
  }

  console.log(`done. migrated=${migrated} skipped=${skipped} failed=${failed}`);
  if (failed) process.exitCode = 1;
}

main()
  .finally(() => prisma.$disconnect())
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
