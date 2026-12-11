import { ConfigService } from "@nestjs/config";
import type { Request } from "express";

export function oauthIssuer(config: ConfigService, req: Request): string {
  const configured = config.get<string>("OAUTH_ISSUER")?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const host = req.get("host") || `localhost:${config.get("PORT") ?? 3000}`;
  const forwarded = req.headers["x-forwarded-proto"];
  const proto = forwarded === "https" || req.secure ? "https" : "http";
  return `${proto}://${host}`;
}

/** RFC 8707 resource: the issuer origin, or the MCP endpoint under it. */
export function isAcceptedResource(resource: string, issuer: string): boolean {
  if (!resource || resource.length > 2000) return false;
  let resourceUrl: URL;
  let issuerUrl: URL;
  try {
    resourceUrl = new URL(resource);
    issuerUrl = new URL(issuer);
  } catch {
    return false;
  }
  if (resourceUrl.username || resourceUrl.password || resourceUrl.search || resourceUrl.hash) return false;
  if (resourceUrl.origin.toLowerCase() !== issuerUrl.origin.toLowerCase()) return false;
  const path = stripSlash(resourceUrl.pathname);
  const issuerPath = stripSlash(issuerUrl.pathname);
  const mcpPath = `${issuerPath === "/" ? "" : issuerPath}/mcp`;
  return path === issuerPath || path === mcpPath;
}

function stripSlash(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.replace(/\/+$/, "");
  return pathname || "/";
}

export type ResourceRead =
  | { present: false }
  | { present: true; invalid: true }
  | { present: true; invalid: false; values: string[] };

export function readResourceValues(source: unknown): ResourceRead {
  if (!source || typeof source !== "object" || Array.isArray(source)) return { present: false };
  if (!Object.prototype.hasOwnProperty.call(source, "resource")) return { present: false };
  const value = (source as Record<string, unknown>).resource;
  if (value == null || value === "") return { present: false };
  if (typeof value === "string") return { present: true, invalid: false, values: [value] };
  if (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 8 &&
    value.every((item) => typeof item === "string" && item !== "")
  ) {
    return { present: true, invalid: false, values: value };
  }
  return { present: true, invalid: true };
}

export function resourceAccepted(read: ResourceRead, issuer: string): boolean {
  if (!read.present) return true;
  if (read.invalid) return false;
  return read.values.every((value) => isAcceptedResource(value, issuer));
}

export function protectedResourceMetadataUrl(issuer: string) {
  return `${issuer}/.well-known/oauth-protected-resource`;
}

export function bearerChallenge(issuer: string) {
  return `Bearer resource_metadata="${protectedResourceMetadataUrl(issuer)}"`;
}

export function insufficientScopeChallenge(issuer: string, scope: string) {
  return `Bearer error="insufficient_scope", scope="${scope}", resource_metadata="${protectedResourceMetadataUrl(issuer)}"`;
}
