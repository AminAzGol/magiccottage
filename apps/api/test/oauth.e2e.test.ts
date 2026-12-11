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
import { ACCESS_TOKEN_TTL_SECONDS } from "../dist/oauth/oauth.constants.js";
import { resetOauthRateLimits } from "../dist/oauth/oauth.rate-limit.js";
import { PrismaService } from "../dist/prisma/prisma.service.js";

const username = "oauth-test-admin";
const password = "cottage-oauth-test";
const redirectUri = "http://127.0.0.1:8787/oauth/callback";

describe("oauth protocol", { concurrency: 1, timeout: 120_000 }, () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication["getHttpServer"]>;
  let adminToken = "";
  let clientId = "";
  let clientSecret = "";

  before(async () => {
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
    const login = await request(server).post("/api/admin/auth/login").send({ username, password });
    assert.ok(login.status === 200 || login.status === 201, JSON.stringify(login.body));
    adminToken = login.body.token as string;
    const created = await request(server)
      .post("/api/admin/oauth/clients")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "OAuth Test Assistant",
        redirectUris: [redirectUri],
        scopes: [
          "articles:read",
          "articles:write",
          "products:read",
          "products:write",
          "orders:read",
          "orders:write",
          "store:manage",
        ],
        grantTypes: ["authorization_code", "refresh_token"],
        isConfidential: true,
      });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    clientId = created.body.clientId as string;
    clientSecret = created.body.clientSecret as string;
    const stored = await prisma.oauthClient.findUnique({ where: { clientId } });
    assert.ok(stored?.secretHash);
    assert.notEqual(stored.secretHash, clientSecret);
    assert.equal(stored.secretHash.includes(clientSecret), false);
    assert.match(stored.secretHash, /^\$argon2/);
  });

  after(async () => {
    const prisma = app?.get(PrismaService);
    if (prisma) {
      if (clientId) await prisma.oauthAuditLog.deleteMany({ where: { clientId } });
      await prisma.oauthClient.deleteMany({ where: { name: "OAuth Test Assistant" } });
      await prisma.siteSetting.deleteMany({ where: { key: "oauth.test" } });
      await prisma.adminUser.deleteMany({ where: { username } });
    }
    await app?.close();
  });

  test("metadata advertises the authorization code and S256", async () => {
    const res = await request(server).get("/.well-known/oauth-authorization-server");
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.authorization_endpoint.endsWith("/oauth/authorize"), true);
    assert.equal(res.body.registration_endpoint, `${res.body.issuer}/oauth/register`);
    assert.deepEqual(res.body.code_challenge_methods_supported, ["S256"]);
    assert.ok(res.body.scopes_supported.includes("store:manage"));
    assert.ok(res.body.token_endpoint_auth_methods_supported.includes("none"));
  });

  test("an unknown redirect is not followed", async () => {
    const res = await request(server).get("/oauth/authorize").query(authorizeQuery("products:read", { redirect_uri: "http://evil.example/steal" }));
    assert.equal(res.status, 400);
    assert.equal(res.headers.location, undefined);
    assert.match(res.text, /نشانی بازگشت/);
  });

  test("missing state redirects an error to the registered URI", async () => {
    const res = await request(server)
      .get("/oauth/authorize")
      .query(authorizeQuery("products:read", { state: undefined }));
    assert.equal(res.status, 302);
    const location = new URL(res.headers.location as string);
    assert.equal(location.origin + location.pathname, redirectUri);
    assert.equal(location.searchParams.get("error"), "invalid_request");
  });

  test("consent screen shows the requested scope after admin login", async () => {
    const agent = request.agent(server);
    const params = authorizeQuery("products:read");
    const page = await agent.get("/oauth/authorize").query(params);
    assert.equal(page.status, 200);
    assert.match(page.text, /OAuth Test Assistant/);
    assert.match(page.text, /ورود/);
    const login = await agent.post("/oauth/authorize").type("form").send({ ...params, decision: "login", username, password });
    assert.equal(login.status, 200, login.text);
    assert.match(login.text, /خواندن کالاها/);
    assert.match(login.text, /اجازه می‌دهم/);
    const approved = await agent.post("/oauth/authorize").type("form").send({ ...params, decision: "approve" });
    assert.equal(approved.status, 302, approved.text);
    const location = new URL(approved.headers.location as string);
    assert.equal(location.searchParams.get("state"), params.state);
    assert.ok(location.searchParams.get("code"));
  });

  test("code exchange, replay, wrong verifier, and wrong secret", async () => {
    const issued = await issueCode("products:read");
    const wrong = await tokenRequest({
      grant_type: "authorization_code",
      code: issued.code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
      code_verifier: "b".repeat(50),
    });
    assert.equal(wrong.status, 400);
    assert.equal(wrong.body.error, "invalid_grant");
    const burned = await tokenRequest({
      grant_type: "authorization_code",
      code: issued.code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
      code_verifier: issued.verifier,
    });
    assert.equal(burned.status, 400);

    const again = await issueCode("products:read");
    const badSecret = await tokenRequest({
      grant_type: "authorization_code",
      code: again.code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: "not-the-secret",
      code_verifier: again.verifier,
    });
    assert.equal(badSecret.status, 401);
    assert.equal(badSecret.body.error, "invalid_client");

    const ok = await tokenRequest({
      grant_type: "authorization_code",
      code: again.code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
      code_verifier: again.verifier,
    });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.expires_in, ACCESS_TOKEN_TTL_SECONDS);
    assert.equal(ok.body.token_type, "Bearer");
    assert.equal(ok.body.scope, "products:read");
    const replay = await tokenRequest({
      grant_type: "authorization_code",
      code: again.code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
      code_verifier: again.verifier,
    });
    assert.equal(replay.status, 400);
    assert.equal(replay.body.error, "invalid_grant");
  });

  test("scopes are enforced on catalog, orders, and store routes", async () => {
    const readOnly = await issueToken("products:read");
    const products = await request(server).get("/api/admin/products").set("Authorization", `Bearer ${readOnly.access_token}`);
    assert.equal(products.status, 200, JSON.stringify(products.body));
    const write = await request(server).post("/api/admin/products").set("Authorization", `Bearer ${readOnly.access_token}`).send({});
    assert.equal(write.status, 403);
    const orders = await request(server).get("/api/admin/orders").set("Authorization", `Bearer ${readOnly.access_token}`);
    assert.equal(orders.status, 403);
    const settings = await request(server).get("/api/admin/settings").set("Authorization", `Bearer ${readOnly.access_token}`);
    assert.equal(settings.status, 403);
    const anon = await request(server).get("/api/admin/products");
    assert.equal(anon.status, 401);

    const writer = await issueToken("products:write orders:read store:manage");
    const create = await request(server).post("/api/admin/products").set("Authorization", `Bearer ${writer.access_token}`).send({});
    assert.equal(create.status, 400);
    const orderList = await request(server).get("/api/admin/orders").set("Authorization", `Bearer ${writer.access_token}`);
    assert.equal(orderList.status, 200, JSON.stringify(orderList.body));
    const orderWrite = await request(server)
      .patch("/api/admin/orders/00000000-0000-4000-8000-000000000001")
      .set("Authorization", `Bearer ${writer.access_token}`)
      .send({});
    assert.equal(orderWrite.status, 403);
    const saved = await request(server)
      .patch("/api/admin/settings")
      .set("Authorization", `Bearer ${writer.access_token}`)
      .send({ key: "oauth.test", value: "1" });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const audits = await request(server).get("/api/admin/oauth/audits").set("Authorization", `Bearer ${adminToken}`);
    assert.equal(audits.status, 200);
    assert.ok(
      audits.body.some((row: { action?: string; clientId?: string }) => row.action === "settings.update" && row.clientId === clientId),
      JSON.stringify(audits.body),
    );
    const article = await request(server).post("/api/admin/articles").set("Authorization", `Bearer ${writer.access_token}`).send({});
    assert.equal(article.status, 403);
  });

  test("refresh rotates, reuse revokes the family, and revocation blocks access", async () => {
    const first = await issueToken("products:read");
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
    const second = await request(server)
      .post("/oauth/token")
      .set("Authorization", `Basic ${basic}`)
      .type("form")
      .send({ grant_type: "refresh_token", refresh_token: first.refresh_token });
    assert.equal(second.status, 200, JSON.stringify(second.body));
    assert.notEqual(second.body.refresh_token, first.refresh_token);
    const third = await tokenRequest({
      grant_type: "refresh_token",
      refresh_token: second.body.refresh_token,
      client_id: clientId,
      client_secret: clientSecret,
    });
    assert.equal(third.status, 200, JSON.stringify(third.body));
    const stillValid = await request(server).get("/api/admin/products").set("Authorization", `Bearer ${second.body.access_token}`);
    assert.equal(stillValid.status, 200);

    const reuse = await tokenRequest({
      grant_type: "refresh_token",
      refresh_token: first.refresh_token,
      client_id: clientId,
      client_secret: clientSecret,
    });
    assert.equal(reuse.status, 400);
    assert.equal(reuse.body.error, "invalid_grant");
    const familyDead = await tokenRequest({
      grant_type: "refresh_token",
      refresh_token: third.body.refresh_token,
      client_id: clientId,
      client_secret: clientSecret,
    });
    assert.equal(familyDead.status, 400);
    const accessDead = await request(server).get("/api/admin/products").set("Authorization", `Bearer ${third.body.access_token}`);
    assert.equal(accessDead.status, 401);

    const live = await issueToken("orders:read");
    const revoked = await request(server).post("/oauth/revoke").type("form").send({
      token: live.access_token,
      token_type_hint: "access_token",
      client_id: clientId,
      client_secret: clientSecret,
    });
    assert.equal(revoked.status, 200);
    const blocked = await request(server).get("/api/admin/orders").set("Authorization", `Bearer ${live.access_token}`);
    assert.equal(blocked.status, 401);
    const refreshed = await tokenRequest({
      grant_type: "refresh_token",
      refresh_token: live.refresh_token,
      client_id: clientId,
      client_secret: clientSecret,
    });
    assert.equal(refreshed.status, 200, JSON.stringify(refreshed.body));
    const grants = await request(server).get("/api/admin/oauth/grants").set("Authorization", `Bearer ${adminToken}`);
    const family = grants.body.find(
      (row: { clientId?: string; scopes?: string[] }) =>
        row.clientId === clientId && row.scopes?.length === 1 && row.scopes[0] === "orders:read",
    );
    assert.ok(family, JSON.stringify(grants.body));
    const cut = await request(server)
      .post(`/api/admin/oauth/grants/${family.familyId}/revoke`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(cut.status, 200, JSON.stringify(cut.body));
    const afterCut = await tokenRequest({
      grant_type: "refresh_token",
      refresh_token: refreshed.body.refresh_token,
      client_id: clientId,
      client_secret: clientSecret,
    });
    assert.equal(afterCut.status, 400);
  });

  function authorizeQuery(scope: string, overrides: Record<string, string | undefined> = {}) {
    const verifier = randomBytes(32).toString("base64url");
    const base: Record<string, string | undefined> = {
      response_type: "code",
      client_id: clientId,
      redirect_uri: redirectUri,
      scope,
      state: randomBytes(16).toString("hex"),
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
      ...overrides,
    };
    return Object.fromEntries(Object.entries(base).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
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
      decision: "approve",
      username,
      password,
    });
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    const location = new URL(approved.body.redirect_to as string);
    assert.equal(location.searchParams.get("state"), state);
    const code = location.searchParams.get("code");
    assert.ok(code);
    return { code, verifier, state };
  }

  async function issueToken(scope: string) {
    const issued = await issueCode(scope);
    const traded = await tokenRequest({
      grant_type: "authorization_code",
      code: issued.code,
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
      code_verifier: issued.verifier,
    });
    assert.equal(traded.status, 200, JSON.stringify(traded.body));
    return traded.body as { access_token: string; refresh_token: string; scope: string };
  }

  function tokenRequest(body: Record<string, string>) {
    return request(server).post("/oauth/token").type("form").send(body);
  }
});
