import { mkdir, unlink, writeFile } from "fs/promises";
import { join } from "path";
import { randomUUID } from "crypto";
import sharp from "sharp";

export const UPLOAD_DIR = join(process.cwd(), "uploads");
const MAX_EDGE = 1400;
const QUALITY = 80;

export async function saveOptimizedImage(input: Buffer | string, basename?: string) {
  const filename = `${basename ?? randomUUID()}.webp`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await sharp(input)
    .rotate()
    .resize(MAX_EDGE, MAX_EDGE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toFile(join(UPLOAD_DIR, filename));
  return `/uploads/${filename}`;
}

export async function saveVideoFile(buffer: Buffer, mimeType: string) {
  const ext =
    mimeType === "video/webm" ? "webm" : mimeType === "video/quicktime" ? "mov" : "mp4";
  const filename = `${randomUUID()}.${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(join(UPLOAD_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

export async function removeUpload(url: string) {
  if (!url.startsWith("/uploads/")) return;
  const name = url.slice("/uploads/".length);
  if (!name || name.includes("/") || name.includes("\\") || name.includes("..")) return;
  await unlink(join(UPLOAD_DIR, name)).catch(() => undefined);
}
