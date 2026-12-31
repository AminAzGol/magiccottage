import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { canonicalHostRedirectUrl, requestHostname, requestProtocol } from "@/lib/site-redirect";

const API_ORIGIN = process.env.API_ORIGIN ?? "http://localhost:3000";

async function apiJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_ORIGIN}/api${path}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function configuredRedirect(path: string) {
  const data = await apiJson<{ targetPath?: string; statusCode?: number }>(
    `/redirects/lookup?path=${encodeURIComponent(path)}`,
  );
  if (!data?.targetPath) return null;
  return { targetPath: data.targetPath, statusCode: data.statusCode === 302 ? 302 : 301 };
}

async function wrongLevelSubcategory(path: string) {
  const parts = path.split("/").filter(Boolean);
  if (parts[0] !== "shop") return null;
  if (parts.length === 2) {
    const shelf = await apiJson<{ slug: string; kind?: string; parent?: { slug: string } | null }>(
      `/categories/${encodeURIComponent(parts[1])}`,
    );
    if (shelf?.kind === "SUBCATEGORY" && shelf.parent?.slug) {
      return `/shop/${shelf.parent.slug}/${shelf.slug}`;
    }
  }
  if (parts.length === 3) {
    const nested = await apiJson(`/categories/${encodeURIComponent(parts[1])}/${encodeURIComponent(parts[2])}`);
    if (nested) return null;
    const sub = await apiJson<{ slug: string; kind?: string; parent?: { slug: string } | null }>(
      `/categories/${encodeURIComponent(parts[2])}`,
    );
    if (sub?.kind === "SUBCATEGORY" && sub.parent?.slug && sub.parent.slug !== parts[1]) {
      return `/shop/${sub.parent.slug}/${sub.slug}`;
    }
  }
  return null;
}

export async function proxy(request: NextRequest) {
  const host = requestHostname(request.headers, request.nextUrl.host);
  const protocol = requestProtocol(request.headers, request.nextUrl.protocol);
  const hostDestination = canonicalHostRedirectUrl({
    host,
    protocol,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
  });
  if (hostDestination) {
    const current = `${protocol}://${host}${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (hostDestination !== current) return NextResponse.redirect(hostDestination, 301);
  }

  const path = request.nextUrl.pathname;
  if (path.startsWith("/api") || path.startsWith("/admin") || path.startsWith("/_next") || path.startsWith("/uploads")) {
    return NextResponse.next();
  }
  const configured = await configuredRedirect(path);
  const taxonomyTarget = configured ? null : await wrongLevelSubcategory(path);
  const targetPath = configured?.targetPath ?? taxonomyTarget;
  if (targetPath && targetPath !== path) {
    const url = request.nextUrl.clone();
    url.pathname = targetPath;
    return NextResponse.redirect(url, configured?.statusCode ?? 301);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
