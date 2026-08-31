const TOKEN_KEY = "cottage-admin-token";

export function getAdminToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setAdminToken(token: string) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAdminToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: unknown,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getAdminToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`/api${path}`, { ...init, headers });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message =
      (data && (data.message || data.error)) ||
      (Array.isArray(data?.message) ? data.message.join("، ") : "خطای سرور");
    throw new ApiError(typeof message === "string" ? message : "خطای سرور", res.status, data);
  }
  return data as T;
}

function readXhrError(xhr: XMLHttpRequest) {
  let data: unknown = null;
  try {
    data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
  } catch {
    data = null;
  }
  const payload = data as { message?: string | string[]; error?: string } | null;
  const message =
    (payload && (payload.message || payload.error)) ||
    (Array.isArray(payload?.message) ? payload.message.join("، ") : "خطای سرور");
  return new ApiError(typeof message === "string" ? message : "خطای سرور", xhr.status, data);
}

export function uploadFileWithProgress<T>(path: string, file: File, onProgress?: (percent: number) => void) {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<T>((resolve, reject) => {
    xhr.open("POST", `/api${path}`);
    const token = getAdminToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    };
    xhr.upload.onload = () => onProgress?.(100);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve((xhr.responseText ? JSON.parse(xhr.responseText) : null) as T);
        } catch (error) {
          reject(error);
        }
        return;
      }
      reject(readXhrError(xhr));
    };
    xhr.onerror = () => reject(new ApiError("ارتباط قطع شد", 0));
    xhr.onabort = () => reject(new DOMException("بارگذاری لغو شد", "AbortError"));
    const data = new FormData();
    data.append("file", file);
    xhr.send(data);
  });
  return { promise, abort: () => xhr.abort() };
}
