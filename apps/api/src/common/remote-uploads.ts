import { BadGatewayException } from "@nestjs/common";

type Json = Record<string, unknown>;

export function uploadsOrigin() {
  const origin = (process.env.UPLOADS_ORIGIN ?? "").trim().replace(/\/$/, "");
  if (!origin) return null;
  try {
    const url = new URL(origin);
    const port = String(process.env.PORT ?? 3000);
    const localPort = url.port || (url.protocol === "https:" ? "443" : "80");
    if ((url.hostname === "localhost" || url.hostname === "127.0.0.1") && localPort === port) {
      return null;
    }
  } catch {
    return null;
  }
  return origin;
}

async function readJson(res: Response): Promise<Json | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as Json;
  } catch {
    return null;
  }
}

function remoteMessage(data: Json | null, fallback: string) {
  const message = data?.message ?? data?.error;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) return message.join("، ");
  return fallback;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function loginToken(origin: string) {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 30_000) return cachedToken.value;
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) return null;
  const res = await fetch(`${origin}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await readJson(res);
  if (!res.ok || typeof data?.token !== "string") return null;
  cachedToken = { value: data.token, expiresAt: now + 6 * 60 * 60 * 1000 };
  return data.token;
}

async function resolveToken(origin: string, authorization?: string) {
  if (authorization?.startsWith("Bearer ")) {
    const token = authorization.slice("Bearer ".length);
    const probe = await fetch(`${origin}/api/admin/media`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (probe.status !== 401) return token;
  }
  const envToken = await loginToken(origin);
  if (!envToken) {
    throw new BadGatewayException("برای بارگذاری روی سرور اصلی ورود مدیر لازم است");
  }
  return envToken;
}

async function remoteFetch(origin: string, path: string, init: RequestInit, authorization?: string) {
  const token = await resolveToken(origin, authorization);
  return fetch(`${origin}/api${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });
}

export async function remoteUpload(file: Express.Multer.File, authorization?: string) {
  const origin = uploadsOrigin();
  if (!origin) return null;
  const body = new FormData();
  body.append(
    "file",
    new File([new Uint8Array(file.buffer)], file.originalname || "upload", { type: file.mimetype }),
  );
  const res = await remoteFetch(
    origin,
    "/admin/uploads",
    { method: "POST", body, signal: AbortSignal.timeout(120_000) },
    authorization,
  );
  const data = await readJson(res);
  if (!res.ok || !data) {
    throw new BadGatewayException(remoteMessage(data, "بارگذاری روی سرور اصلی ناموفق بود"));
  }
  return data;
}

export async function remoteRemove(id: string, authorization?: string) {
  const origin = uploadsOrigin();
  if (!origin) return false;
  const res = await remoteFetch(
    origin,
    `/admin/media/${id}`,
    { method: "DELETE", signal: AbortSignal.timeout(15_000) },
    authorization,
  );
  if (res.status === 404) return false;
  if (!res.ok) {
    const data = await readJson(res);
    throw new BadGatewayException(remoteMessage(data, "حذف پرونده روی سرور اصلی ناموفق بود"));
  }
  return true;
}
