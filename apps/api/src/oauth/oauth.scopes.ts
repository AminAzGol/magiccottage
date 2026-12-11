import { OAUTH_SCOPE_IDS, type OauthScope } from "@magic-cottage/shared";

export type ScopeRequirement =
  | { kind: "all"; scopes: string[] }
  | { kind: "any"; scopes: string[] }
  | { kind: "admin" };

const SCOPE_SET = new Set<string>(OAUTH_SCOPE_IDS);

export function parseScopeList(scope: string | undefined): OauthScope[] | null {
  if (!scope || !scope.trim() || scope.length > 500) return null;
  const parts = scope.trim().split(/\s+/);
  const seen = new Set<string>();
  const out: OauthScope[] = [];
  for (const part of parts) {
    if (!SCOPE_SET.has(part)) return null;
    if (seen.has(part)) continue;
    seen.add(part);
    out.push(part as OauthScope);
  }
  return out.length ? out : null;
}

export function adminPath(raw: string): string {
  const path = raw.split("?")[0];
  const marker = "/admin/";
  const idx = path.indexOf(marker);
  if (idx >= 0) return path.slice(idx).replace(/\/+$/, "") || "/admin";
  if (path === "/admin" || path.endsWith("/admin")) return "/admin";
  return path;
}

export function routePattern(req: { path?: string; baseUrl?: string; route?: { path?: string } }): string {
  const routePath = req.route?.path ?? "";
  const base = req.baseUrl ?? "";
  const combined = routePath
    ? `${base}${routePath.startsWith("/") ? routePath : `/${routePath}`}`
    : "";
  const candidates = [routePath, combined, req.path ?? ""];
  return candidates.find((item) => item.includes("/admin")) ?? req.path ?? routePath;
}

export function scopesFor(method: string, rawPath: string): ScopeRequirement {
  const path = adminPath(rawPath);
  const read = method.toUpperCase() === "GET" || method.toUpperCase() === "HEAD";
  const under = (prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

  if (under("/admin/products")) {
    return { kind: "all", scopes: [read ? "products:read" : "products:write"] };
  }
  if (under("/admin/articles")) {
    return { kind: "all", scopes: [read ? "articles:read" : "articles:write"] };
  }
  if (under("/admin/orders")) {
    return { kind: "all", scopes: [read ? "orders:read" : "orders:write"] };
  }
  if (under("/admin/media") || under("/admin/uploads")) {
    return read
      ? { kind: "any", scopes: ["products:read", "articles:read", "orders:read", "store:manage"] }
      : { kind: "any", scopes: ["products:write", "articles:write", "store:manage"] };
  }
  if (under("/admin/payment-audits")) {
    return { kind: "any", scopes: ["orders:read", "store:manage"] };
  }
  if (under("/admin/origins") || under("/admin/categories") || under("/admin/collections") || under("/admin/tags")) {
    if (read) return { kind: "any", scopes: ["products:read", "products:write", "store:manage"] };
    return { kind: "all", scopes: ["store:manage"] };
  }
  if (
    under("/admin/promotions") ||
    under("/admin/settings") ||
    under("/admin/shipping") ||
    under("/admin/sms-audits") ||
    under("/admin/notifications")
  ) {
    return { kind: "all", scopes: ["store:manage"] };
  }
  return { kind: "admin" };
}

export function scopeAllows(granted: string[], requirement: ScopeRequirement): boolean {
  if (requirement.kind === "admin") return false;
  const have = new Set(granted);
  if (requirement.kind === "all") return requirement.scopes.every((scope) => have.has(scope));
  return requirement.scopes.some((scope) => have.has(scope));
}

export function requiredScopeHeader(requirement: ScopeRequirement): string {
  if (requirement.kind === "admin") return "";
  return requirement.scopes.join(" ");
}
