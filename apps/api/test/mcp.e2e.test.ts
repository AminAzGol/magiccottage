import "dotenv/config";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { after, before, describe, test } from "node:test";
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import * as argon2 from "argon2";
import request from "supertest";
import { AppModule } from "../dist/app.module.js";
import { configureApp } from "../dist/configure-app.js";
import { bearerChallenge } from "../dist/oauth/oauth.issuer.js";
import { resetOauthRateLimits } from "../dist/oauth/oauth.rate-limit.js";
import { PrismaService } from "../dist/prisma/prisma.service.js";

const username = "mcp-oauth-admin";
const password = "cottage-mcp-test";
const redirectUri = "http://127.0.0.1:8787/oauth/callback";
const publicName = "Grok Cottage";
const confidentialName = "Confidential MCP";

const issuer = "http://127.0.0.1:3000";

describe("mcp oauth connector", { concurrency: 1, timeout: 120_000 }, () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication["getHttpServer"]>;
  let clientId = "";
  const previousIssuer = process.env.OAUTH_ISSUER;

  before(async () => {
    process.env.OAUTH_ISSUER = issuer;
    resetOauthRateLimits();
    app = await NestFactory.create(AppModule, { logger: false });
    configureApp(app);
    await app.init();
    server = app.getHttpServer();
    const prisma = app.get(PrismaService);
    await prisma.adminUser.upsert({
      where: { username },
      update: { passwordHash: await argon2.hash(password) },
      create: { username, passwordHash: await argon2.hash(password) },
    });
    const metadata = await request(server).get("/.well-known/oauth-authorization-server");
    assert.equal(metadata.status, 200, JSON.stringify(metadata.body));
    assert.equal(metadata.body.issuer, issuer);
    assert.equal(metadata.body.registration_endpoint, `${issuer}/oauth/register`);
  });

  after(async () => {
    if (previousIssuer === undefined) delete process.env.OAUTH_ISSUER;
    else process.env.OAUTH_ISSUER = previousIssuer;
    const prisma = app?.get(PrismaService);
    if (prisma) {
      await prisma.oauthClient.deleteMany({ where: { name: { in: [publicName, confidentialName] } } });
      await prisma.adminUser.deleteMany({ where: { username } });
    }
    await app?.close();
  });

  test("protected resource metadata points MCP clients at the authorization server", async () => {
    const root = await request(server).get("/.well-known/oauth-protected-resource");
    const nested = await request(server).get("/.well-known/oauth-protected-resource/mcp");
    for (const res of [root, nested]) {
      assert.equal(res.status, 200, JSON.stringify(res.body));
      assert.equal(res.body.resource, `${issuer}/mcp`);
      assert.deepEqual(res.body.authorization_servers, [issuer]);
      assert.deepEqual(res.body.bearer_methods_supported, ["header"]);
      assert.ok(res.body.scopes_supported.includes("articles:read"));
      assert.ok(res.body.scopes_supported.includes("store:manage"));
    }
    const cors = await request(server)
      .options("/.well-known/oauth-protected-resource")
      .set("Origin", "https://grok.example")
      .set("Access-Control-Request-Method", "GET");
    assert.equal(cors.status, 204);
    assert.equal(cors.headers["access-control-allow-origin"], "*");
    assert.match(String(cors.headers["access-control-expose-headers"]), /WWW-Authenticate/);
  });

  test("dynamic registration rejects bad redirects and issues public or confidential clients", async () => {
    const bad = await request(server).post("/oauth/register").send({
      client_name: confidentialName,
      redirect_uris: ["http://evil.example/cb"],
      token_endpoint_auth_method: "none",
    });
    assert.equal(bad.status, 400, JSON.stringify(bad.body));
    assert.equal(bad.body.error, "invalid_redirect_uri");

    const confidential = await request(server).post("/oauth/register").send({
      client_name: confidentialName,
      redirect_uris: ["https://assistant.example/oauth/callback"],
      token_endpoint_auth_method: "client_secret_post",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      scope: "products:read",
    });
    assert.equal(confidential.status, 201, JSON.stringify(confidential.body));
    assert.equal(confidential.body.token_endpoint_auth_method, "client_secret_post");
    assert.equal(confidential.body.client_secret_expires_at, 0);
    assert.match(confidential.body.client_secret, /^mcs_/);
    assert.equal(confidential.body.scope, "products:read");
    const prisma = app.get(PrismaService);
    const stored = await prisma.oauthClient.findUnique({ where: { clientId: confidential.body.client_id } });
    assert.equal(stored?.isConfidential, true);
    assert.match(stored?.secretHash ?? "", /^\$argon2/);
    assert.equal(stored?.secretHash?.includes(confidential.body.client_secret), false);

    const pub = await request(server).post("/oauth/register").send({
      client_name: publicName,
      redirect_uris: [redirectUri, "http://localhost:3000/callback"],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      scope: "articles:read products:read orders:read store:manage",
    });
    assert.equal(pub.status, 201, JSON.stringify(pub.body));
    assert.equal(pub.body.client_secret, undefined);
    assert.equal(pub.body.token_endpoint_auth_method, "none");
    assert.equal(pub.body.client_name, publicName);
    clientId = pub.body.client_id as string;
    const publicRow = await prisma.oauthClient.findUnique({ where: { clientId } });
    assert.equal(publicRow?.secretHash, null);
    assert.equal(publicRow?.isConfidential, false);
  });

  test("consent shows the dynamic client and a bad resource is not a token", async () => {
    const params = authorizeQuery("articles:read", { resource: `${issuer}/mcp` });
    const agent = request.agent(server);
    const page = await agent.get("/oauth/authorize").query(params);
    assert.equal(page.status, 200, page.text);
    assert.match(page.text, /Grok Cottage/);
    assert.match(page.text, /name="resource"/);
    assert.match(page.text, new RegExp(escapeRegExp(`${issuer}/mcp`)));
    const consent = await agent.post("/oauth/authorize").type("form").send({ ...params, decision: "login", username, password });
    assert.equal(consent.status, 200, consent.text);
    assert.match(consent.text, /خواندن مقالات/);
    assert.match(consent.text, /Grok Cottage/);
    assert.match(consent.text, /name="resource"/);

    const denied = await request(server).post("/oauth/authorize").set("Accept", "application/json").send({
      ...authorizeQuery("articles:read"),
      resource: "https://evil.example/mcp",
      decision: "approve",
      username,
      password,
    });
    assert.equal(denied.status, 400, JSON.stringify(denied.body));
    assert.equal(denied.body.error, "invalid_target");
    assert.match(denied.body.redirect_to, /error=invalid_target/);
  });

  test("public PKCE plus resource issues a token the MCP endpoint accepts", async () => {
    const issued = await issueCode("articles:read");
    const wrongResource = await tokenRequest({
      grant_type: "authorization_code",
      code: issued.code,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: issued.verifier,
      resource: "https://evil.example/mcp",
    });
    assert.equal(wrongResource.status, 400, JSON.stringify(wrongResource.body));
    assert.equal(wrongResource.body.error, "invalid_target");

    const traded = await tokenRequest({
      grant_type: "authorization_code",
      code: issued.code,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: issued.verifier,
      resource: `${issuer}/mcp`,
    });
    assert.equal(traded.status, 200, JSON.stringify(traded.body));
    assert.equal(traded.body.scope, "articles:read");
    assert.equal(traded.body.token_type, "Bearer");
    const access = traded.body.access_token as string;

    const refreshed = await tokenRequest({
      grant_type: "refresh_token",
      refresh_token: traded.body.refresh_token,
      client_id: clientId,
      resource: issuer,
    });
    assert.equal(refreshed.status, 200, JSON.stringify(refreshed.body));
    const token = refreshed.body.access_token as string;

    const anon = await request(server).post("/mcp").send({ jsonrpc: "2.0", id: 1, method: "initialize" });
    assert.equal(anon.status, 401, JSON.stringify(anon.body));
    assert.equal(anon.headers["www-authenticate"], bearerChallenge(issuer));
    const badToken = await request(server)
      .get("/mcp")
      .set("Authorization", "Bearer not-a-token");
    assert.equal(badToken.status, 401);
    assert.equal(badToken.headers["www-authenticate"], bearerChallenge(issuer));

    const cors = await request(server)
      .options("/mcp")
      .set("Origin", "https://grok.example")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,content-type,mcp-protocol-version");
    assert.equal(cors.status, 204);
    assert.equal(cors.headers["access-control-allow-origin"], "*");
    assert.match(String(cors.headers["access-control-allow-headers"]), /MCP-Protocol-Version/);

    const init = await mcp(token, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "grok", version: "1" } } });
    assert.equal(init.status, 200, JSON.stringify(init.body));
    assert.equal(init.body.result.protocolVersion, "2025-06-18");
    assert.equal(init.body.result.serverInfo.name, "magic-cottage");
    assert.equal(init.headers["mcp-protocol-version"], "2025-06-18");

    const noted = await mcp(token, { jsonrpc: "2.0", method: "notifications/initialized" });
    assert.equal(noted.status, 202);

    const listed = await mcp(token, { jsonrpc: "2.0", id: 2, method: "tools/list" });
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    const names = listed.body.result.tools.map((tool: { name: string }) => tool.name);
    assert.ok(names.includes("list_articles"));
    assert.ok(names.includes("create_article"));
    assert.ok(names.includes("get_store_summary"));

    const articles = await mcp(token, {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "list_articles", arguments: {} },
    });
    assert.equal(articles.status, 200, JSON.stringify(articles.body));
    assert.equal(articles.body.result.isError, false);
    const rows = JSON.parse(articles.body.result.content[0].text);
    assert.ok(Array.isArray(rows));

    const forbidden = await mcp(token, {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "get_store_summary", arguments: {} },
    });
    assert.equal(forbidden.status, 403, JSON.stringify(forbidden.body));
    assert.match(forbidden.headers["www-authenticate"], /error="insufficient_scope"/);
    assert.match(forbidden.headers["www-authenticate"], /scope="store:manage"/);
    assert.equal(forbidden.body.error.data.scope, "store:manage");

    const products = await mcp(token, {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "list_products", arguments: {} },
    });
    assert.equal(products.status, 403);
    assert.match(products.headers["www-authenticate"], /scope="products:read"/);

    const idle = await request(server).get("/mcp").set("Authorization", `Bearer ${token}`);
    assert.equal(idle.status, 405);
    assert.equal(idle.headers.allow, "POST");
    const removed = await request(server).delete("/mcp").set("Authorization", `Bearer ${access}`);
    assert.equal(removed.status, 405);

    const shop = await request(server)
      .options("/api/settings/home")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "GET")
      .set("Access-Control-Request-Headers", "authorization,content-type");
    assert.equal(shop.status, 204);
    assert.equal(shop.headers["access-control-allow-origin"], "http://localhost:5173");
    assert.equal(String(shop.headers["access-control-allow-credentials"]), "true");
    const foreign = await request(server).get("/api/settings/home").set("Origin", "https://evil.example");
    assert.notEqual(foreign.headers["access-control-allow-origin"], "*");
    assert.notEqual(foreign.headers["access-control-allow-origin"], "https://evil.example");
  });

  function authorizeQuery(scope: string, overrides: Record<string, string> = {}) {
    const verifier = randomBytes(32).toString("base64url");
    return {
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      scope,
      state: randomBytes(16).toString("hex"),
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
      ...overrides,
    };
  }

  async function issueCode(scope: string) {
    const verifier = randomBytes(32).toString("base64url");
    const state = randomBytes(16).toString("hex");
    const approved = await request(server).post("/oauth/authorize").set("Accept", "application/json").send({
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      scope,
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
      resource: `${issuer}/mcp`,
      decision: "approve",
      username,
      password,
    });
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    const location = new URL(approved.body.redirect_to as string);
    const code = location.searchParams.get("code");
    assert.ok(code);
    assert.equal(location.searchParams.get("error"), null);
    return { code, verifier, state };
  }

  function tokenRequest(body: Record<string, string>) {
    return request(server).post("/oauth/token").type("form").send(body);
  }

  function mcp(token: string, body: Record<string, unknown>) {
    return request(server)
      .post("/mcp")
      .set("Authorization", `Bearer ${token}`)
      .set("Accept", "application/json, text/event-stream")
      .set("MCP-Protocol-Version", "2025-06-18")
      .send(body);
  }
});

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
