import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

function env(name: string) {
  return (process.env[name] ?? "").trim();
}

export function s3Config() {
  const endpoint = env("S3_ENDPOINT").replace(/\/$/, "");
  const bucket = env("S3_BUCKET");
  const accessKeyId = env("S3_ACCESS_KEY");
  const secretAccessKey = env("S3_SECRET_KEY");
  const region = env("S3_REGION") || "ir-thr-at1";
  const publicBase = env("S3_PUBLIC_URL").replace(/\/$/, "");
  const forcePathStyle = env("S3_FORCE_PATH_STYLE") === "true";
  const acl = env("S3_ACL");
  return { endpoint, bucket, accessKeyId, secretAccessKey, region, publicBase, forcePathStyle, acl };
}

export function s3Enabled() {
  const { endpoint, bucket, accessKeyId, secretAccessKey } = s3Config();
  return Boolean(endpoint && bucket && accessKeyId && secretAccessKey);
}

function publicOrigin() {
  const { endpoint, bucket, publicBase } = s3Config();
  if (publicBase) return publicBase;
  const url = new URL(endpoint);
  return `${url.protocol}//${bucket}.${url.host}`;
}

export function s3PublicUrl(key: string) {
  return `${publicOrigin()}/${key.replace(/^\//, "")}`;
}

export function keyFromPublicUrl(url: string) {
  const origin = publicOrigin();
  if (!url.startsWith(`${origin}/`)) return null;
  const key = url.slice(origin.length + 1);
  return key.includes("..") ? null : key;
}

export function isS3Url(url: string) {
  return Boolean(keyFromPublicUrl(url));
}

let client: S3Client | null = null;

function s3() {
  if (!s3Enabled()) throw new Error("S3 is not configured");
  if (!client) {
    const { endpoint, region, accessKeyId, secretAccessKey, forcePathStyle } = s3Config();
    client = new S3Client({
      region,
      endpoint,
      forcePathStyle,
      credentials: { accessKeyId, secretAccessKey },
    });
  }
  return client;
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  const { bucket, acl } = s3Config();
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
      ...(acl === "none" ? {} : { ACL: (acl || "public-read") as "public-read" }),
    }),
  );
  return s3PublicUrl(key);
}

export async function deleteObject(key: string) {
  const { bucket } = s3Config();
  await s3().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}
