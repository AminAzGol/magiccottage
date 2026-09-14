import { mkdir, unlink, writeFile } from "fs/promises";
import { join } from "path";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { deleteObject, isS3Url, keyFromPublicUrl, putObject, s3Enabled } from "./object-storage";

export const UPLOAD_DIR = join(process.cwd(), "uploads");
const MAX_EDGE = 1400;
const QUALITY = 80;

export async function optimizeImageBuffer(input: Buffer | string) {
  return sharp(input)
    .rotate()
    .resize(MAX_EDGE, MAX_EDGE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toBuffer();
}

async function storeFile(filename: string, body: Buffer, contentType: string) {
  const key = `uploads/${filename}`;
  if (s3Enabled()) return putObject(key, body, contentType);
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(join(UPLOAD_DIR, filename), body);
  return `/uploads/${filename}`;
}

export async function saveOptimizedImage(input: Buffer | string, basename?: string) {
  const filename = `${basename ?? randomUUID()}.webp`;
  const body = await optimizeImageBuffer(input);
  return storeFile(filename, body, "image/webp");
}

export async function saveVideoFile(buffer: Buffer, mimeType: string) {
  const ext =
    mimeType === "video/webm" ? "webm" : mimeType === "video/quicktime" ? "mov" : "mp4";
  const filename = `${randomUUID()}.${ext}`;
  return storeFile(filename, buffer, mimeType);
}

export async function removeUpload(url: string) {
  if (isS3Url(url)) {
    const key = keyFromPublicUrl(url);
    if (key) await deleteObject(key).catch(() => undefined);
    return;
  }
  if (!url.startsWith("/uploads/")) return;
  const name = url.slice("/uploads/".length);
  if (!name || name.includes("/") || name.includes("\\") || name.includes("..")) return;
  await unlink(join(UPLOAD_DIR, name)).catch(() => undefined);
}
