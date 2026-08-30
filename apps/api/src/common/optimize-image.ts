import { mkdir } from "fs/promises";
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
