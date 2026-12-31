import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import * as argon2 from "argon2";
import request from "supertest";
import { AppModule } from "../dist/app.module.js";
import { configureApp } from "../dist/configure-app.js";
import { PrismaService } from "../dist/prisma/prisma.service.js";

const stamp = Date.now().toString(36);
const prefix = `t${stamp}`;
const username = `tax-admin-${stamp}`;
const password = "cottage-taxonomy-test";

describe("taxonomy themes and redirects", { concurrency: 1, timeout: 180_000 }, () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication["getHttpServer"]>;
  let prisma: PrismaService;
  let token = "";
  let typeId = "";
  let subId = "";
  let otherTypeId = "";
  let themeId = "";
  let productId = "";
  const shelfIds: string[] = [];
  const productIds: string[] = [];
  const themeIds: string[] = [];
  const redirectIds: string[] = [];

  function auth() {
    return {
      post: (url: string) => request(server).post(url).set("Authorization", `Bearer ${token}`),
      patch: (url: string) => request(server).patch(url).set("Authorization", `Bearer ${token}`),
      get: (url: string) => request(server).get(url).set("Authorization", `Bearer ${token}`),
      delete: (url: string) => request(server).delete(url).set("Authorization", `Bearer ${token}`),
    };
  }

  before(async () => {
    process.env.KAVENEGAR_API_KEY = "";
    process.env.S3_BUCKET = "";
    app = await NestFactory.create(AppModule, { logger: false });
    configureApp(app);
    await app.init();
    server = app.getHttpServer();
    prisma = app.get(PrismaService);
    await prisma.adminUser.upsert({
      where: { username },
      update: { passwordHash: await argon2.hash(password) },
      create: { username, passwordHash: await argon2.hash(password) },
    });
    const login = await request(server).post("/api/admin/auth/login").send({ username, password });
    assert.ok(login.status === 200 || login.status === 201, JSON.stringify(login.body));
    token = login.body.token as string;
  });

  after(async () => {
    if (prisma) {
      if (redirectIds.length) await prisma.urlRedirect.deleteMany({ where: { id: { in: redirectIds } } });
      if (productIds.length) await prisma.product.deleteMany({ where: { id: { in: productIds } } });
      if (themeIds.length) await prisma.theme.deleteMany({ where: { id: { in: themeIds } } });
      if (shelfIds.length) {
        await prisma.shelf.deleteMany({ where: { id: { in: shelfIds }, kind: "SUBCATEGORY" } });
        await prisma.shelf.deleteMany({ where: { id: { in: shelfIds } } });
      }
      await prisma.adminUser.deleteMany({ where: { username } });
    }
    await app?.close();
  });

  test("admin can create a product type, subcategory, and reject invalid parentage", async () => {
    const type = await auth().post("/api/admin/categories").send({
      slug: `${prefix}-mugs`,
      name: "ماگ آزمون",
      kind: "PRODUCT_TYPE",
    });
    assert.equal(type.status, 201, JSON.stringify(type.body));
    typeId = type.body.id;
    shelfIds.push(typeId);

    const other = await auth().post("/api/admin/categories").send({
      slug: `${prefix}-planters`,
      name: "گلدان آزمون",
      kind: "PRODUCT_TYPE",
      isIndexable: false,
    });
    assert.equal(other.status, 201, JSON.stringify(other.body));
    otherTypeId = other.body.id;
    shelfIds.push(otherTypeId);

    const nested = await auth().post("/api/admin/categories").send({
      slug: `${prefix}-bad-child`,
      name: "نادرست",
      kind: "SUBCATEGORY",
      parentId: typeId,
    });
    assert.equal(nested.status, 201, JSON.stringify(nested.body));
    subId = nested.body.id;
    shelfIds.push(subId);

    const underSub = await auth().post("/api/admin/categories").send({
      slug: `${prefix}-too-deep`,
      name: "عمیق",
      kind: "SUBCATEGORY",
      parentId: subId,
    });
    assert.equal(underSub.status, 400, JSON.stringify(underSub.body));

    const typeWithParent = await auth().post("/api/admin/categories").send({
      slug: `${prefix}-typed-child`,
      name: "نوع با مادر",
      kind: "PRODUCT_TYPE",
      parentId: typeId,
    });
    assert.equal(typeWithParent.status, 400, JSON.stringify(typeWithParent.body));
  });

  test("public category tree and parentage validation", async () => {
    const tree = await request(server).get("/api/categories").query({ tree: 1 });
    assert.equal(tree.status, 200, JSON.stringify(tree.body));
    const mugs = tree.body.find((row: { id: string }) => row.id === typeId);
    assert.ok(mugs);
    assert.equal(mugs.children.some((child: { id: string }) => child.id === subId), true);

    const detail = await request(server).get(`/api/categories/${prefix}-mugs`);
    assert.equal(detail.status, 200, JSON.stringify(detail.body));
    assert.equal(detail.body.kind, "PRODUCT_TYPE");

    const ok = await request(server).get(`/api/categories/${prefix}-mugs/${prefix}-bad-child`);
    assert.equal(ok.status, 200, JSON.stringify(ok.body));

    const wrongParent = await request(server).get(`/api/categories/${prefix}-planters/${prefix}-bad-child`);
    assert.equal(wrongParent.status, 404, JSON.stringify(wrongParent.body));
  });

  test("themes endpoints and product filters", async () => {
    const theme = await auth().post("/api/admin/themes").send({
      slug: `${prefix}-hp`,
      name: "هری پاتر آزمون",
      kind: "FANDOM",
      isIndexable: true,
    });
    assert.equal(theme.status, 201, JSON.stringify(theme.body));
    themeId = theme.body.id;
    themeIds.push(themeId);

    const product = await auth().post("/api/admin/products").send({
      slug: `${prefix}-mug`,
      name: `ماگ تم ${stamp}`,
      subtitle: "",
      description: "ماگ آزمون طبقه‌بندی",
      origin: `طبقه ${stamp}`,
      property: "",
      weightGram: 200,
      priceToman: 120_000,
      kind: "UNIQUE",
      uniqueAvailable: true,
      isActive: true,
      primaryShelfId: typeId,
      subcategoryId: subId,
      themeIds: [themeId],
      craftStyle: "HAND_PAINTED",
      shelfIds: [typeId],
    });
    assert.equal(product.status, 201, JSON.stringify(product.body));
    productId = product.body.id;
    productIds.push(productId);
    assert.equal(product.body.primaryShelfId, typeId);
    assert.equal(product.body.subcategoryId, subId);

    const mismatch = await auth().post("/api/admin/products").send({
      slug: `${prefix}-bad-sub`,
      name: `ماگ بد ${stamp}`,
      subtitle: "",
      description: "زیردسته نامعتبر",
      origin: `طبقه ${stamp}`,
      property: "",
      weightGram: 200,
      priceToman: 120_000,
      kind: "UNIQUE",
      primaryShelfId: otherTypeId,
      subcategoryId: subId,
      shelfIds: [],
    });
    assert.equal(mismatch.status, 400, JSON.stringify(mismatch.body));

    const listed = await request(server).get("/api/themes");
    assert.equal(listed.status, 200);
    assert.ok(listed.body.some((row: { id: string }) => row.id === themeId));

    const themeDetail = await request(server).get(`/api/themes/${prefix}-hp`);
    assert.equal(themeDetail.status, 200, JSON.stringify(themeDetail.body));

    const byTheme = await request(server).get("/api/products").query({ theme: `${prefix}-hp` });
    assert.equal(byTheme.status, 200);
    assert.ok(byTheme.body.items.some((row: { id: string }) => row.id === productId));
    assert.equal(byTheme.body.items.find((row: { id: string }) => row.id === productId).primaryShelf.slug, `${prefix}-mugs`);

    const bySub = await request(server).get("/api/products").query({ subcategory: `${prefix}-bad-child` });
    assert.ok(bySub.body.items.some((row: { id: string }) => row.id === productId));

    const byCraft = await request(server).get("/api/products").query({ craft: "hand-painted", q: stamp });
    assert.ok(byCraft.body.items.some((row: { id: string }) => row.id === productId));

    const inStock = await request(server).get("/api/products").query({ inStock: "true", q: stamp });
    assert.ok(inStock.body.items.some((row: { id: string }) => row.id === productId));
  });

  test("redirects reject chains and lookup returns a single hop", async () => {
    const first = await auth().post("/api/admin/redirects").send({
      sourcePath: `/shop/${prefix}-old`,
      targetPath: `/shop/${prefix}-mugs`,
      isActive: true,
    });
    assert.equal(first.status, 201, JSON.stringify(first.body));
    redirectIds.push(first.body.id);

    const chain = await auth().post("/api/admin/redirects").send({
      sourcePath: `/shop/${prefix}-older`,
      targetPath: `/shop/${prefix}-old`,
      isActive: true,
    });
    assert.equal(chain.status, 400, JSON.stringify(chain.body));

    const lookup = await request(server).get("/api/redirects/lookup").query({ path: `/shop/${prefix}-old` });
    assert.equal(lookup.status, 200, JSON.stringify(lookup.body));
    assert.equal(lookup.body.targetPath, `/shop/${prefix}-mugs`);
    assert.equal(lookup.body.statusCode, 301);
  });

  test("collections accept a null shelf", async () => {
    const created = await auth().post("/api/admin/collections").send({
      slug: `${prefix}-set`,
      name: "ست بدون قفسه",
      productIds: [productId],
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.shelfId, null);
    const shop = await request(server).get(`/api/collections/${prefix}-set`);
    assert.equal(shop.status, 200, JSON.stringify(shop.body));
    assert.equal(shop.body.shelf, null);
    await auth().delete(`/api/admin/collections/${created.body.id}`);
  });
});
