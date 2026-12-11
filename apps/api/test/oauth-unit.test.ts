import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { OAUTH_SCOPE_IDS, createOauthClientSchema, isOauthRedirectUri } from "@magic-cottage/shared";
import { pkceMatches, pkceS256 } from "../src/oauth/oauth.crypto";
import { OauthProtocolError } from "../src/oauth/oauth.errors";
import { isAcceptedResource, readResourceValues, resourceAccepted } from "../src/oauth/oauth.issuer";
import { parseDynamicRegistration } from "../src/oauth/oauth.registration";
import { consumeRateLimit, resetOauthRateLimits } from "../src/oauth/oauth.rate-limit";
import { scopeAllows, scopesFor } from "../src/oauth/oauth.scopes";
import { negotiateProtocol, parseMcpMessage } from "../src/mcp/mcp.protocol";
import { MCP_TOOLS } from "../src/mcp/mcp.tools";

describe("oauth units", () => {
  test("redirect URIs allow https and loopback http only", () => {
    assert.equal(isOauthRedirectUri("https://assistant.example/oauth/callback"), true);
    assert.equal(isOauthRedirectUri("http://127.0.0.1:8787/oauth/callback"), true);
    assert.equal(isOauthRedirectUri("http://localhost:3000/cb"), true);
    assert.equal(isOauthRedirectUri("http://[::1]:3000/cb"), true);
    assert.equal(isOauthRedirectUri("http://evil.example/cb"), false);
    assert.equal(isOauthRedirectUri("https://assistant.example/cb*"), false);
    assert.equal(isOauthRedirectUri("https://user:pass@assistant.example/cb"), false);
    assert.equal(isOauthRedirectUri("https://assistant.example/cb#frag"), false);
    assert.equal(isOauthRedirectUri("javascript:alert(1)"), false);
  });

  test("client schema rejects a non-https public redirect", () => {
    const parsed = createOauthClientSchema.safeParse({
      name: "Trello Guy",
      redirectUris: ["http://evil.example/cb"],
      scopes: ["products:read"],
      isConfidential: true,
    });
    assert.equal(parsed.success, false);
    const ok = createOauthClientSchema.safeParse({
      name: "Trello Guy",
      redirectUris: ["https://assistant.example/oauth/callback", "http://127.0.0.1:8787/oauth/callback"],
      scopes: ["products:read", "products:read"],
    });
    assert.equal(ok.success, true);
    if (ok.success) {
      assert.deepEqual(ok.data.scopes, ["products:read"]);
      assert.deepEqual(ok.data.grantTypes, ["authorization_code", "refresh_token"]);
      assert.equal(ok.data.isConfidential, true);
    }
  });

  test("PKCE S256 matches only the original verifier", () => {
    const verifier = "a".repeat(43);
    const challenge = pkceS256(verifier);
    assert.equal(pkceMatches(verifier, challenge), true);
    assert.equal(pkceMatches(`${verifier}x`.slice(0, 50), challenge), false);
    assert.equal(pkceMatches("short", challenge), false);
  });

  test("scope map enforces resource verbs", () => {
    assert.deepEqual(scopesFor("GET", "/api/admin/products"), { kind: "all", scopes: ["products:read"] });
    assert.deepEqual(scopesFor("POST", "/api/admin/products/:id"), { kind: "all", scopes: ["products:write"] });
    assert.deepEqual(scopesFor("PATCH", "/admin/orders/:id/status"), { kind: "all", scopes: ["orders:write"] });
    assert.deepEqual(scopesFor("GET", "/api/admin/settings"), { kind: "all", scopes: ["store:manage"] });
    assert.equal(scopeAllows(["products:read"], scopesFor("POST", "/api/admin/products")), false);
    assert.equal(scopeAllows(["products:write"], scopesFor("POST", "/api/admin/uploads")), true);
    assert.equal(scopeAllows(["products:read"], scopesFor("POST", "/api/admin/oauth/clients")), false);
  });

  test("resource parameter accepts the issuer and the MCP endpoint", () => {
    const issuer = "https://api.magiccottage.ir";
    assert.equal(isAcceptedResource(`${issuer}/mcp`, issuer), true);
    assert.equal(isAcceptedResource(`${issuer}/mcp/`, issuer), true);
    assert.equal(isAcceptedResource(issuer, issuer), true);
    assert.equal(isAcceptedResource("https://evil.example/mcp", issuer), false);
    assert.equal(isAcceptedResource(`${issuer}/oauth/token`, issuer), false);
    assert.equal(isAcceptedResource(`${issuer}/mcp?x=1`, issuer), false);
    const accepted = readResourceValues({ resource: `${issuer}/mcp` });
    assert.equal(resourceAccepted(accepted, issuer), true);
    assert.equal(resourceAccepted(readResourceValues({}), issuer), true);
    assert.equal(resourceAccepted(readResourceValues({ resource: ["https://evil.example"] }), issuer), false);
    assert.equal(resourceAccepted(readResourceValues({ resource: 1 }), issuer), false);
  });

  test("dynamic registration accepts public PKCE clients and rejects bad redirects", () => {
    const parsed = parseDynamicRegistration({
      client_name: "Grok",
      redirect_uris: ["https://assistant.example/callback", "http://127.0.0.1:8787/cb"],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      scope: "articles:read products:read",
    });
    assert.equal(parsed.name, "Grok");
    assert.equal(parsed.isConfidential, false);
    assert.deepEqual(parsed.scopes, ["articles:read", "products:read"]);
    const defaults = parseDynamicRegistration({
      redirect_uris: ["http://localhost:3000/callback"],
    });
    assert.equal(defaults.tokenEndpointAuthMethod, "none");
    assert.deepEqual(defaults.scopes, [...OAUTH_SCOPE_IDS]);
    assert.equal(defaults.grantTypes.includes("authorization_code"), true);
    const secret = parseDynamicRegistration({
      redirect_uris: ["https://assistant.example/callback"],
      token_endpoint_auth_method: "client_secret_basic",
      client_name: "Desk",
    });
    assert.equal(secret.isConfidential, true);
    assert.throws(
      () => parseDynamicRegistration({ redirect_uris: ["http://evil.example/cb"], token_endpoint_auth_method: "none" }),
      (error: unknown) => error instanceof OauthProtocolError && error.error === "invalid_redirect_uri",
    );
    assert.throws(
      () => parseDynamicRegistration({ redirect_uris: ["https://ok.example/cb"], scope: "not-a-scope" }),
      (error: unknown) => error instanceof OauthProtocolError && error.error === "invalid_client_metadata",
    );
  });

  test("MCP messages negotiate protocol versions and reject batches", () => {
    assert.equal(negotiateProtocol("2025-03-26"), "2025-03-26");
    assert.equal(negotiateProtocol("nope"), "2025-06-18");
    const parsed = parseMcpMessage({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    assert.equal(parsed.ok, true);
    if (parsed.ok) assert.equal(parsed.message.hasId, true);
    const note = parseMcpMessage({ jsonrpc: "2.0", method: "notifications/initialized" });
    assert.equal(note.ok, true);
    if (note.ok) assert.equal(note.message.hasId, false);
    const batch = parseMcpMessage([]);
    assert.equal(batch.ok, false);
    assert.equal(MCP_TOOLS.some((tool) => tool.name === "list_articles" && tool.scope === "articles:read"), true);
    assert.equal(MCP_TOOLS.some((tool) => tool.name === "update_order_status" && tool.scope === "orders:write"), true);
    assert.equal(MCP_TOOLS.some((tool) => tool.name === "get_store_summary" && tool.scope === "store:manage"), true);
    assert.equal(MCP_TOOLS.length, 15);
  });

  test("rate limit blocks the next call in the window", () => {
    resetOauthRateLimits();
    assert.equal(consumeRateLimit("unit", 2, 60_000).ok, true);
    assert.equal(consumeRateLimit("unit", 2, 60_000).ok, true);
    const blocked = consumeRateLimit("unit", 2, 60_000);
    assert.equal(blocked.ok, false);
    resetOauthRateLimits();
  });
});
