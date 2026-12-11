import { OAUTH_SCOPE_IDS, isOauthRedirectUri, type OauthScope } from "@magic-cottage/shared";
import { OauthProtocolError } from "./oauth.errors";
import { parseScopeList } from "./oauth.scopes";

const AUTH_METHODS = ["none", "client_secret_basic", "client_secret_post"] as const;
const GRANT_TYPES = ["authorization_code", "refresh_token"] as const;

export type DynamicAuthMethod = (typeof AUTH_METHODS)[number];

export type DynamicRegistration = {
  name: string;
  redirectUris: string[];
  grantTypes: Array<(typeof GRANT_TYPES)[number]>;
  scopes: OauthScope[];
  isConfidential: boolean;
  tokenEndpointAuthMethod: DynamicAuthMethod;
};

export function parseDynamicRegistration(body: unknown): DynamicRegistration {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new OauthProtocolError("invalid_client_metadata", "Registration body must be a JSON object", 400);
  }
  const record = body as Record<string, unknown>;
  const redirectUris = parseRedirects(record.redirect_uris);
  const name = parseName(record.client_name);
  const tokenEndpointAuthMethod = parseAuthMethod(record.token_endpoint_auth_method);
  const grantTypes = parseGrants(record.grant_types);
  const scopes = parseScopes(record.scope);
  if (record.response_types !== undefined) parseResponseTypes(record.response_types);
  return {
    name,
    redirectUris,
    grantTypes,
    scopes,
    isConfidential: tokenEndpointAuthMethod !== "none",
    tokenEndpointAuthMethod,
  };
}

export function dynamicRegistrationResponse(
  row: {
    clientId: string;
    name: string;
    redirectUris: string[];
    grantTypes: string[];
    scopes: string[];
    createdAt: Date;
  },
  secret: string | null,
  method: DynamicAuthMethod,
) {
  return {
    client_id: row.clientId,
    client_id_issued_at: Math.floor(row.createdAt.getTime() / 1000),
    client_name: row.name,
    redirect_uris: row.redirectUris,
    grant_types: row.grantTypes,
    response_types: ["code"],
    token_endpoint_auth_method: method,
    scope: row.scopes.join(" "),
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
  };
}

function parseRedirects(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new OauthProtocolError("invalid_redirect_uri", "redirect_uris must list at least one URI", 400);
  }
  if (value.length > 10) {
    throw new OauthProtocolError("invalid_redirect_uri", "at most 10 redirect URIs are allowed", 400);
  }
  const uris: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !isOauthRedirectUri(item)) {
      throw new OauthProtocolError(
        "invalid_redirect_uri",
        "redirect URIs must be https, or http on localhost and 127.0.0.1",
        400,
      );
    }
    if (uris.includes(item)) {
      throw new OauthProtocolError("invalid_redirect_uri", "redirect_uris contains a duplicate", 400);
    }
    uris.push(item);
  }
  return uris;
}

function parseName(value: unknown): string {
  if (value == null) return "MCP client";
  if (typeof value !== "string") {
    throw new OauthProtocolError("invalid_client_metadata", "client_name must be a string", 400);
  }
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!cleaned) return "MCP client";
  if (cleaned.length > 80) {
    throw new OauthProtocolError("invalid_client_metadata", "client_name is too long", 400);
  }
  return cleaned;
}

function parseAuthMethod(value: unknown): DynamicAuthMethod {
  if (value == null || value === "") return "none";
  if (typeof value !== "string" || !AUTH_METHODS.includes(value as DynamicAuthMethod)) {
    throw new OauthProtocolError(
      "invalid_client_metadata",
      "token_endpoint_auth_method must be none, client_secret_basic, or client_secret_post",
      400,
    );
  }
  return value as DynamicAuthMethod;
}

function parseGrants(value: unknown): Array<(typeof GRANT_TYPES)[number]> {
  if (value == null) return ["authorization_code", "refresh_token"];
  if (!Array.isArray(value) || value.length === 0) {
    throw new OauthProtocolError("invalid_client_metadata", "grant_types must be a non-empty array", 400);
  }
  const grants: Array<(typeof GRANT_TYPES)[number]> = [];
  for (const item of value) {
    if (typeof item !== "string" || !GRANT_TYPES.includes(item as (typeof GRANT_TYPES)[number])) {
      throw new OauthProtocolError(
        "invalid_client_metadata",
        "only authorization_code and refresh_token grants are supported",
        400,
      );
    }
    if (!grants.includes(item as (typeof GRANT_TYPES)[number])) grants.push(item as (typeof GRANT_TYPES)[number]);
  }
  if (!grants.includes("authorization_code")) {
    throw new OauthProtocolError("invalid_client_metadata", "authorization_code grant is required", 400);
  }
  return grants;
}

function parseResponseTypes(value: unknown) {
  if (!Array.isArray(value) || value.length !== 1 || value[0] !== "code") {
    throw new OauthProtocolError("invalid_client_metadata", "only response_type code is supported", 400);
  }
}

function parseScopes(value: unknown): OauthScope[] {
  if (value == null) return [...OAUTH_SCOPE_IDS];
  if (typeof value !== "string") {
    throw new OauthProtocolError("invalid_client_metadata", "scope must be a space-delimited string", 400);
  }
  const scopes = parseScopeList(value);
  if (!scopes) {
    throw new OauthProtocolError("invalid_client_metadata", "scope contains an unsupported value", 400);
  }
  return scopes;
}
