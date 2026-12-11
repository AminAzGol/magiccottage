import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createOauthClientSchema, isOauthRedirectUri } from "@magic-cottage/shared";
import { pkceMatches, pkceS256 } from "../src/oauth/oauth.crypto";
import { consumeRateLimit, resetOauthRateLimits } from "../src/oauth/oauth.rate-limit";
import { scopeAllows, scopesFor } from "../src/oauth/oauth.scopes";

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

  test("rate limit blocks the next call in the window", () => {
    resetOauthRateLimits();
    assert.equal(consumeRateLimit("unit", 2, 60_000).ok, true);
    assert.equal(consumeRateLimit("unit", 2, 60_000).ok, true);
    const blocked = consumeRateLimit("unit", 2, 60_000);
    assert.equal(blocked.ok, false);
    resetOauthRateLimits();
  });
});
