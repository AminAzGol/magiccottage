import { formatIssueLine } from "@magic-cottage/shared";

const TOKEN_KEY = "cottage-admin-token";
const CUSTOMER_TOKEN_KEY = "cottage-customer-token";

export function getAdminToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setAdminToken(token: string) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAdminToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}

export function getCustomerToken() {
  return localStorage.getItem(CUSTOMER_TOKEN_KEY);
}

export function setCustomerToken(token: string) {
  localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
}

export function clearCustomerToken() {
  localStorage.removeItem(CUSTOMER_TOKEN_KEY);
}

export class ApiError extends Error {
  details: string[];

  constructor(
    message: string,
    public status: number,
    public body?: unknown,
  ) {
    const details = issueMessages(body);
    super(details.length ? details.join("، ") : message);
    this.details = details.length ? details : message ? [message] : [];
  }
}

function unwrapIssues(data: unknown): unknown[] {
  if (!data || typeof data !== "object") return [];
  const row = data as { issues?: unknown; message?: unknown };
  if (Array.isArray(row.issues)) return row.issues;
  if (row.message && typeof row.message === "object") {
    const inner = row.message as { issues?: unknown };
    if (Array.isArray(inner.issues)) return inner.issues;
  }
  return [];
}

function issueMessages(data: unknown): string[] {
  return unwrapIssues(data)
    .map((issue) => {
      if (typeof issue === "string") return issue;
      if (!issue || typeof issue !== "object") return "";
      const row = issue as { label?: unknown; field?: unknown; path?: unknown; message?: unknown };
      const message = typeof row.message === "string" ? row.message.trim() : "";
      if (!message) return "";
      return formatIssueLine({
        label: typeof row.label === "string" ? row.label : undefined,
        field: typeof row.field === "string" ? row.field : undefined,
        path: typeof row.path === "string" ? row.path : undefined,
        message,
      });
    })
    .filter(Boolean);
}

export function formatApiError(error: unknown, fallback = "خطای سرور") {
  if (!(error instanceof ApiError)) return fallback;
  return error.message || fallback;
}

function messageFromBody(data: unknown) {
  const issues = issueMessages(data);
  if (issues.length) return issues.join("، ");
  const row = data as { message?: unknown; error?: unknown } | null;
  if (typeof row?.message === "string" && row.message) return row.message;
  if (Array.isArray(row?.message)) return row.message.filter((item) => typeof item === "string").join("، ");
  if (typeof row?.error === "string" && row.error) return row.error;
  return "خطای سرور";
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = path.startsWith("/admin") ? getAdminToken() : getCustomerToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`/api${path}`, { ...init, headers });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(res.ok ? "پاسخ نامعتبر" : messageFromBody(null), res.status);
    }
  }
  if (!res.ok) {
    throw new ApiError(messageFromBody(data), res.status, data);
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
  const payload = data as { message?: unknown; error?: string } | null;
  return new ApiError(messageFromBody(payload), xhr.status, data);
}

export function uploadFileWithProgress<T>(path: string, file: File, onProgress?: (percent: number) => void) {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<T>((resolve, reject) => {
    xhr.open("POST", `/api${path}`);
    const token = path.startsWith("/admin") ? getAdminToken() : getCustomerToken();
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
