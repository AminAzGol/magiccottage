import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import * as argon2 from "argon2";
import { exportSPKI, generateKeyPair, SignJWT } from "jose";
import request from "supertest";
import { AppModule } from "../dist/app.module.js";
import { configureApp } from "../dist/configure-app.js";
import { PrismaService } from "../dist/prisma/prisma.service.js";

const stamp = Date.now().toString(36);
const prefix = `r${stamp}`;
const username = `reg-admin-${stamp}`;
const password = "cottage-regression-test";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

type HttpServer = ReturnType<INestApplication["getHttpServer"]>;

describe("pre-oauth product surface", { concurrency: 1, timeout: 180_000 }, () => {
  let app: INestApplication;
  let server: HttpServer;
  let prisma: PrismaService;
  let token = "";
  let shelfId = "";
  let otherShelfId = "";
  let shippingId = "";
  let inactiveShippingId = "";
  let mediaId = "";
  let mediaUrl = "";
  let uniqueProductId = "";
  let standardProductId = "";
  let standardSkuId = "";
  let tagId = "";
  let torobKey: CryptoKey;
  const phones: string[] = [];
  const productIds: string[] = [];
  const shelfIds: string[] = [];
  const collectionIds: string[] = [];
  const articleIds: string[] = [];
  const tagIds: string[] = [];
  const promotionIds: string[] = [];
  const shippingIds: string[] = [];
  const mediaIds: string[] = [];
  const orderIds: string[] = [];
  let phoneSerial = 100;
  let savedHome: { value: string } | null = null;
  let savedCrafting: { value: string } | null = null;
  let savedNotification: { intervalHours: number; isActive: boolean; phones: string[] } | null = null;
  const originalFetch = globalThis.fetch;
  let zibalCalls = 0;
  let torobCancelCalls = 0;
  let torobCancelMode: "ok" | "fail" = "ok";
  const torobCancelTokens: string[] = [];

  before(async () => {
    process.env.KAVENEGAR_API_KEY = "";
    process.env.S3_ENDPOINT = "https://s3.ir-thr-at1.arvanstorage.ir";
    process.env.S3_REGION = "ir-thr-at1";
    process.env.S3_BUCKET = "";
    process.env.S3_ACCESS_KEY = "";
    process.env.S3_SECRET_KEY = "";
    process.env.S3_PUBLIC_URL = "";
    process.env.UPLOADS_ORIGIN = "";
    process.env.TOROB_WEBHOOK_TOKEN = "";
    process.env.TOROB_AUD = "regression-torob";
    const keys = await generateKeyPair("EdDSA", { crv: "Ed25519" });
    torobKey = keys.privateKey;
    process.env.TOROB_PUBLIC_KEY = await exportSPKI(keys.publicKey);

    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (url.includes("gateway.zibal.ir/v1/request")) {
        zibalCalls += 1;
        const trackId = 900000 + zibalCalls;
        return Response.json({ result: 100, trackId });
      }
      if (url.includes("gateway.zibal.ir/v1/verify")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { trackId?: string | number };
        return Response.json({ result: 100, refNumber: `ref-${body.trackId}`, status: 1 });
      }
      if (url.includes("/api/online/v1/oauth/token")) {
        return Response.json({ access_token: "regression-torobpay-token" });
      }
      if (url.includes("/api/online/payment/v1/cancel")) {
        torobCancelCalls += 1;
        const body = JSON.parse(String(init?.body ?? "{}")) as { paymentToken?: string };
        if (body.paymentToken) torobCancelTokens.push(body.paymentToken);
        if (torobCancelMode === "fail") {
          return Response.json({
            successful: false,
            error: { code: 1001, user_message: "مهلت لغو ترب‌پی گذشته است" },
          });
        }
        return Response.json({ successful: true, response: { transactionId: "regression-cancel" } });
      }
      return originalFetch(input, init);
    };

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

    savedHome = await prisma.siteSetting.findUnique({ where: { key: "home.promoText" } });
    savedCrafting = await prisma.siteSetting.findUnique({ where: { key: "crafting.days" } });
    const note = await prisma.adminNotification.findUnique({
      where: { kind: "ORDER_DIGEST" },
      include: { recipients: true },
    });
    savedNotification = note
      ? { intervalHours: note.intervalHours, isActive: note.isActive, phones: note.recipients.map((row) => row.phone) }
      : null;

    const shelf = await createShelf(`${prefix}-shelf`, "قفسه رگرسیون");
    shelfId = shelf.id;
    const other = await createShelf(`${prefix}-other`, "قفسه دیگر رگرسیون");
    otherShelfId = other.id;
    const activeShip = await auth().post("/api/admin/shipping").send({ name: `رگرسیون پیشتاز ${stamp}`, priceToman: 45_000, estimatedDays: 3, isActive: true });
    assert.equal(activeShip.status, 201, JSON.stringify(activeShip.body));
    shippingId = activeShip.body.id as string;
    shippingIds.push(shippingId);
    const inactiveShip = await auth().post("/api/admin/shipping").send({ name: `رگرسیون خاموش ${stamp}`, priceToman: 10_000, estimatedDays: 9, isActive: false });
    assert.equal(inactiveShip.status, 201, JSON.stringify(inactiveShip.body));
    inactiveShippingId = inactiveShip.body.id as string;
    shippingIds.push(inactiveShippingId);

    const uploaded = await auth().post("/api/admin/uploads").attach("file", png, { filename: "pixel.png", contentType: "image/png" });
    assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body));
    mediaId = uploaded.body.id as string;
    mediaUrl = uploaded.body.url as string;
    mediaIds.push(mediaId);

    const tag = await auth().post("/api/admin/tags").send({ slug: `${prefix}-tag`, name: `برچسب ${stamp}` });
    assert.equal(tag.status, 201, JSON.stringify(tag.body));
    tagId = tag.body.id as string;
    tagIds.push(tagId);

    const unique = await createProduct({ slug: `${prefix}-unique`, name: `ماگ یکتا ${stamp}`, kind: "UNIQUE", priceToman: 100_000, shelfIds: [shelfId], tagIds: [tagId], mediaIds: [mediaId], isFeatured: true });
    uniqueProductId = unique.id;
    const standard = await createProduct({ slug: `${prefix}-standard`, name: `شمع موجودی ${stamp}`, kind: "STANDARD", stock: 8, priceToman: 80_000, shelfIds: [shelfId], mediaIds: [mediaId] });
    standardProductId = standard.id;
    standardSkuId = standard.skus[0].id as string;
  });

  after(async () => {
    globalThis.fetch = originalFetch;
    if (prisma) {
      if (orderIds.length) await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
      if (phones.length) {
        await prisma.order.deleteMany({ where: { phone: { in: phones } } });
        await prisma.customer.deleteMany({ where: { phone: { in: phones } } });
        await prisma.smsAudit.deleteMany({ where: { receptor: { in: phones } } });
      }
      await prisma.smsAudit.deleteMany({ where: { idempotencyKey: { startsWith: prefix } } });
      if (articleIds.length) await prisma.article.deleteMany({ where: { id: { in: articleIds } } });
      if (promotionIds.length) await prisma.promotion.deleteMany({ where: { id: { in: promotionIds } } });
      if (collectionIds.length) await prisma.collection.deleteMany({ where: { id: { in: collectionIds } } });
      if (productIds.length) await prisma.product.deleteMany({ where: { id: { in: productIds } } });
      if (shelfIds.length) await prisma.shelf.deleteMany({ where: { id: { in: shelfIds } } });
      if (tagIds.length) await prisma.tag.deleteMany({ where: { id: { in: tagIds } } });
      if (shippingIds.length) await prisma.shippingMethod.deleteMany({ where: { id: { in: shippingIds } } });
      if (mediaIds.length) await prisma.media.deleteMany({ where: { id: { in: mediaIds } } });
      await prisma.origin.deleteMany({ where: { name: { startsWith: `رگرسیون ${stamp}` } } });
      await prisma.adminUser.deleteMany({ where: { username } });
      await restoreSetting("home.promoText", savedHome);
      await restoreSetting("crafting.days", savedCrafting);
      if (savedNotification) {
        await request(server)
          .patch("/api/admin/notifications/ORDER_DIGEST")
          .set("Authorization", `Bearer ${token}`)
          .send({ intervalHours: savedNotification.intervalHours, isActive: savedNotification.isActive, phones: savedNotification.phones });
      }
    }
    await app?.close();
  });

  test("admin login returns a bearer token and the username", async () => {
    const res = await request(server).post("/api/admin/auth/login").send({ username, password });
    assert.ok(res.status === 200 || res.status === 201, JSON.stringify(res.body));
    assert.equal(res.body.username, username);
    assert.equal(typeof res.body.token, "string");
    assert.ok(String(res.body.token).includes("."));
  });

  test("admin login rejects a wrong password, an unknown user, and a missing field", async () => {
    const wrong = await request(server).post("/api/admin/auth/login").send({ username, password: "nope" });
    assert.equal(wrong.status, 401, JSON.stringify(wrong.body));
    const missingUser = await request(server).post("/api/admin/auth/login").send({ username: `${username}-missing`, password });
    assert.equal(missingUser.status, 401, JSON.stringify(missingUser.body));
    const missing = await request(server).post("/api/admin/auth/login").send({ username });
    assert.equal(missing.status, 400, JSON.stringify(missing.body));
    const blank = await request(server).post("/api/admin/auth/login").send({ username: "", password: "" });
    assert.equal(blank.status, 400, JSON.stringify(blank.body));
  });

  test("admin catalog routes reject anonymous, malformed, and customer tokens", async () => {
    const anon = await request(server).get("/api/admin/products");
    assert.equal(anon.status, 401, JSON.stringify(anon.body));
    const malformed = await request(server).get("/api/admin/products").set("Authorization", "Bearer not-a-jwt");
    assert.equal(malformed.status, 401, JSON.stringify(malformed.body));
    const expired = await request(server).get("/api/admin/orders").set("Authorization", `Bearer ${await signJwt({ typ: "admin", sub: "x" }, "-10s")}`);
    assert.equal(expired.status, 401, JSON.stringify(expired.body));
    const customer = await request(server).get("/api/admin/products").set("Authorization", `Bearer ${await signJwt({ typ: "customer", sub: "x", phone: "09120000000" }, "1h")}`);
    assert.equal(customer.status, 401, JSON.stringify(customer.body));
    const ok = await auth().get("/api/admin/products");
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.ok(Array.isArray(ok.body));
  });

  test("public categories, tags, and shipping omit inactive methods", async () => {
    const categories = await request(server).get("/api/categories");
    assert.equal(categories.status, 200, JSON.stringify(categories.body));
    assert.ok(categories.body.some((row: { id: string }) => row.id === shelfId));
    const tags = await request(server).get("/api/tags");
    assert.equal(tags.status, 200);
    assert.ok(tags.body.some((row: { id: string }) => row.id === tagId));
    const shipping = await request(server).get("/api/shipping-methods");
    assert.equal(shipping.status, 200, JSON.stringify(shipping.body));
    assert.ok(shipping.body.some((row: { id: string }) => row.id === shippingId));
    assert.equal(shipping.body.some((row: { id: string }) => row.id === inactiveShippingId), false);
  });

  test("public products list, filter, sort, and reject an invalid query", async () => {
    const listed = await request(server).get("/api/products").query({ q: `ماگ یکتا ${stamp}` });
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    assert.equal(listed.headers["cache-control"], "no-store");
    assert.equal(listed.body.total >= 1, true);
    assert.equal(listed.body.items[0].slug, `${prefix}-unique`);
    assert.equal(listed.body.items[0].origin, `رگرسیون ${stamp}`);
    const featured = await request(server).get("/api/products").query({ featured: "true", q: stamp });
    assert.equal(featured.status, 200);
    assert.ok(featured.body.items.some((row: { id: string }) => row.id === uniqueProductId));
    assert.equal(featured.body.items.some((row: { id: string }) => row.id === standardProductId), false);
    const shelf = await request(server).get("/api/products").query({ category: `${prefix}-shelf`, pageSize: 1 });
    assert.equal(shelf.status, 200);
    assert.equal(shelf.body.pageSize, 1);
    assert.ok(shelf.body.pageCount >= 1);
    const tag = await request(server).get("/api/products").query({ tag: `${prefix}-tag` });
    assert.equal(tag.status, 200);
    assert.ok(tag.body.items.some((row: { id: string }) => row.id === uniqueProductId));
    const prices = await request(server).get("/api/products").query({ ids: `${standardProductId},${uniqueProductId}`, sort: "price-asc" });
    assert.equal(prices.status, 200, JSON.stringify(prices.body));
    assert.equal(prices.body.items[0].id, standardProductId);
    const range = await request(server).get("/api/products").query({ minPrice: 90_000, maxPrice: 110_000, q: stamp });
    assert.equal(range.status, 200);
    assert.ok(range.body.items.some((row: { id: string }) => row.id === uniqueProductId));
    assert.equal(range.body.items.some((row: { id: string }) => row.id === standardProductId), false);
    const unknownShelf = await request(server).get("/api/products").query({ category: `${prefix}-missing` });
    assert.equal(unknownShelf.status, 200);
    assert.equal(unknownShelf.body.total, 0);
    const badSort = await request(server).get("/api/products").query({ sort: "nope" });
    assert.equal(badSort.status, 400, JSON.stringify(badSort.body));
    const badPage = await request(server).get("/api/products").query({ page: 0 });
    assert.equal(badPage.status, 400, JSON.stringify(badPage.body));
  });

  test("price bounds and product detail, related items, and missing slugs", async () => {
    const bounds = await request(server).get("/api/products/price-bounds");
    assert.equal(bounds.status, 200, JSON.stringify(bounds.body));
    assert.equal(typeof bounds.body.min, "number");
    assert.ok(bounds.body.max > bounds.body.min);
    assert.equal(bounds.body.min % 10_000, 0);
    const detail = await request(server).get(`/api/products/${prefix}-unique`);
    assert.equal(detail.status, 200, JSON.stringify(detail.body));
    assert.equal(detail.body.id, uniqueProductId);
    assert.equal(detail.body.soldOut, false);
    const folded = await request(server).get(`/api/products/${prefix.toUpperCase()}-UNIQUE`);
    assert.equal(folded.status, 200, JSON.stringify(folded.body));
    assert.equal(folded.body.id, uniqueProductId);
    const related = await request(server).get(`/api/products/${prefix}-unique/related`);
    assert.equal(related.status, 200, JSON.stringify(related.body));
    assert.ok(related.body.some((row: { id: string }) => row.id === standardProductId));
    const missingRelated = await request(server).get(`/api/products/${prefix}-missing/related`);
    assert.equal(missingRelated.status, 200);
    assert.deepEqual(missingRelated.body, []);
    const missing = await request(server).get(`/api/products/${prefix}-missing`);
    assert.equal(missing.status, 404, JSON.stringify(missing.body));
  });

  test("an inactive product stays in the admin catalog and leaves the shop", async () => {
    const hidden = await createProduct({ slug: `${prefix}-hidden`, name: `پنهان ${stamp}`, kind: "UNIQUE", isActive: false, shelfIds: [shelfId] });
    const shop = await request(server).get(`/api/products/${prefix}-hidden`);
    assert.equal(shop.status, 404, JSON.stringify(shop.body));
    const admin = await auth().get(`/api/admin/products/${hidden.id}`);
    assert.equal(admin.status, 200, JSON.stringify(admin.body));
    assert.equal(admin.body.isActive, false);
    const badId = await auth().get("/api/admin/products/not-a-uuid");
    assert.equal(badId.status, 404, JSON.stringify(badId.body));
    const missing = await auth().get("/api/admin/products/00000000-0000-4000-8000-000000000099");
    assert.equal(missing.status, 404, JSON.stringify(missing.body));
  });

  test("admin product create rejects invalid inventory, duplicate slugs, and unknown ids", async () => {
    const invalid = await auth().post("/api/admin/products").send({ name: "ناقص" });
    assert.equal(invalid.status, 400, JSON.stringify(invalid.body));
    const duplicate = await auth().post("/api/admin/products").send(productBody({ slug: `${prefix}-unique` }));
    assert.equal(duplicate.status, 400, JSON.stringify(duplicate.body));
    const pieces = await auth().post("/api/admin/products").send(productBody({ slug: `${prefix}-bad-variant`, kind: "VARIANT", pieces: [{ name: "سبز" }, { name: "سبز" }] }));
    assert.equal(pieces.status, 400, JSON.stringify(pieces.body));
    const options = await auth().post("/api/admin/products").send(productBody({
      slug: `${prefix}-bad-options`,
      kind: "STANDARD",
      options: [{ name: "اندازه", values: ["کوچک", "کوچک"] }],
      skus: [{ values: ["کوچک"], stock: 1, isDefault: true }],
    }));
    assert.equal(options.status, 400, JSON.stringify(options.body));
    const shelf = await auth().post("/api/admin/products").send(productBody({ slug: `${prefix}-bad-shelf`, shelfIds: ["00000000-0000-4000-8000-000000000088"] }));
    assert.equal(shelf.status, 400, JSON.stringify(shelf.body));
  });

  test("admin can rename a product and a missing product cannot be updated or deleted", async () => {
    const created = await createProduct({ slug: `${prefix}-rename`, name: `قبل ${stamp}`, kind: "UNIQUE" });
    const renamed = await auth().patch(`/api/admin/products/${created.id}`).send(productBody({ slug: `${prefix}-rename`, name: `بعد ${stamp}` }));
    assert.equal(renamed.status, 200, JSON.stringify(renamed.body));
    assert.equal(renamed.body.name, `بعد ${stamp}`);
    const shop = await request(server).get(`/api/products/${prefix}-rename`);
    assert.equal(shop.status, 200);
    assert.equal(shop.body.name, `بعد ${stamp}`);
    const missing = await auth().patch("/api/admin/products/00000000-0000-4000-8000-000000000077").send(productBody({ slug: `${prefix}-gone` }));
    assert.equal(missing.status, 404, JSON.stringify(missing.body));
    const deleted = await auth().delete(`/api/admin/products/${created.id}`);
    assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
    productIds.splice(productIds.indexOf(created.id), 1);
    const afterDelete = await request(server).get(`/api/products/${prefix}-rename`);
    assert.equal(afterDelete.status, 404);
    const deleteMissing = await auth().delete("/api/admin/products/00000000-0000-4000-8000-000000000077");
    assert.equal(deleteMissing.status, 404, JSON.stringify(deleteMissing.body));
  });

  test("variant products publish their pieces and origins are listed", async () => {
    const created = await createProduct({
      slug: `${prefix}-variant`,
      name: `چندگونه ${stamp}`,
      kind: "VARIANT",
      pieces: [
        { name: "سبز", isAvailable: true },
        { name: "مهتابی", isAvailable: false },
      ],
      shelfIds: [shelfId],
      mediaIds: [mediaId],
    });
    assert.equal(created.pieces.length, 2);
    const shop = await request(server).get(`/api/products/${prefix}-variant`);
    assert.equal(shop.status, 200, JSON.stringify(shop.body));
    assert.equal(shop.body.kind, "VARIANT");
    assert.equal(shop.body.soldOut, false);
    const origins = await auth().get("/api/admin/origins");
    assert.equal(origins.status, 200);
    assert.ok(origins.body.some((row: { name: string }) => row.name === `رگرسیون ${stamp}`));
  });

  test("admin shelves reject duplicate slugs and missing media, then block deletion while a collection remains", async () => {
    const duplicate = await auth().post("/api/admin/categories").send({ slug: `${prefix}-shelf`, name: "تکراری" });
    assert.equal(duplicate.status, 400, JSON.stringify(duplicate.body));
    const media = await auth().post("/api/admin/categories").send({ slug: `${prefix}-shelf-media`, name: "رسانه", mediaIds: ["00000000-0000-4000-8000-000000000066"] });
    assert.equal(media.status, 400, JSON.stringify(media.body));
    const created = await createShelf(`${prefix}-locked`, "قفسه قفل");
    const collection = await auth().post("/api/admin/collections").send({ slug: `${prefix}-lock`, name: "مجموعه قفل", shelfId: created.id, productIds: [uniqueProductId] });
    assert.equal(collection.status, 201, JSON.stringify(collection.body));
    collectionIds.push(collection.body.id as string);
    const blocked = await auth().delete(`/api/admin/categories/${created.id}`);
    assert.equal(blocked.status, 400, JSON.stringify(blocked.body));
    const removedCollection = await auth().delete(`/api/admin/collections/${collection.body.id}`);
    assert.equal(removedCollection.status, 200, JSON.stringify(removedCollection.body));
    collectionIds.pop();
    const removed = await auth().delete(`/api/admin/categories/${created.id}`);
    assert.equal(removed.status, 200, JSON.stringify(removed.body));
    shelfIds.splice(shelfIds.indexOf(created.id), 1);
    const missing = await auth().delete("/api/admin/categories/00000000-0000-4000-8000-000000000055");
    assert.equal(missing.status, 404, JSON.stringify(missing.body));
  });

  test("admin can rename a shelf and the public list follows", async () => {
    const created = await createShelf(`${prefix}-edit-shelf`, "قبل از ویرایش");
    const updated = await auth().patch(`/api/admin/categories/${created.id}`).send({ slug: `${prefix}-edit-shelf`, name: "بعد از ویرایش", sortOrder: 4, mediaIds: [mediaId] });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.name, "بعد از ویرایش");
    const listed = await auth().get("/api/admin/categories");
    assert.equal(listed.status, 200);
    assert.ok(listed.body.some((row: { id: string; name: string }) => row.id === created.id && row.name === "بعد از ویرایش"));
    const missing = await auth().patch("/api/admin/categories/00000000-0000-4000-8000-000000000044").send({ slug: `${prefix}-nope`, name: "نیست" });
    assert.equal(missing.status, 404, JSON.stringify(missing.body));
  });

  test("collections expose a bundle price and hide inactive or missing slugs", async () => {
    const created = await auth().post("/api/admin/collections").send({
      slug: `${prefix}-bundle`,
      name: `مجموعه ${stamp}`,
      description: "خرید با هم",
      discountPercent: 10,
      shelfId,
      productIds: [standardProductId],
      mediaIds: [mediaId],
      isActive: true,
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    collectionIds.push(created.body.id as string);
    const shop = await request(server).get(`/api/collections/${prefix}-bundle`);
    assert.equal(shop.status, 200, JSON.stringify(shop.body));
    assert.equal(shop.body.bundleBaseToman, 80_000);
    assert.equal(shop.body.bundlePriceToman, 72_000);
    assert.equal(shop.headers["cache-control"], "no-store");
    const list = await request(server).get("/api/collections");
    assert.equal(list.status, 200);
    assert.ok(list.body.some((row: { id: string }) => row.id === created.body.id));
    const inactive = await auth().post("/api/admin/collections").send({ slug: `${prefix}-asleep`, name: "خاموش", shelfId, isActive: false });
    assert.equal(inactive.status, 201, JSON.stringify(inactive.body));
    collectionIds.push(inactive.body.id as string);
    const hidden = await request(server).get("/api/collections");
    assert.equal(hidden.body.some((row: { id: string }) => row.id === inactive.body.id), false);
    const missing = await request(server).get(`/api/collections/${prefix}-missing`);
    assert.equal(missing.status, 404);
    const badShelf = await auth().post("/api/admin/collections").send({ slug: `${prefix}-noshelf`, name: "بی قفسه", shelfId: "00000000-0000-4000-8000-000000000033" });
    assert.equal(badShelf.status, 400, JSON.stringify(badShelf.body));
    const duplicate = await auth().post("/api/admin/collections").send({ slug: `${prefix}-bundle`, name: "تکراری", shelfId });
    assert.equal(duplicate.status, 400, JSON.stringify(duplicate.body));
    const patched = await auth().patch(`/api/admin/collections/${created.body.id}`).send({ slug: `${prefix}-bundle`, name: `مجموعه ویرایش ${stamp}`, shelfId, productIds: [uniqueProductId, standardProductId], discountPercent: 10 });
    assert.equal(patched.status, 200, JSON.stringify(patched.body));
    const missingPatch = await auth().patch("/api/admin/collections/00000000-0000-4000-8000-000000000022").send({ slug: `${prefix}-gone-col`, name: "نیست", shelfId });
    assert.equal(missingPatch.status, 404, JSON.stringify(missingPatch.body));
    const missingDelete = await auth().delete("/api/admin/collections/00000000-0000-4000-8000-000000000022");
    assert.equal(missingDelete.status, 404, JSON.stringify(missingDelete.body));
  });

  test("articles stay private until published, and the about page is its own route", async () => {
    const beforeAbout = await request(server).get("/api/articles/about");
    const aboutAlreadyPublic = beforeAbout.status === 200;
    const draft = await auth().post("/api/admin/articles").send({ slug: `${prefix}-draft`, title: `پیش‌نویس ${stamp}`, isPublished: false, sections: [{ layout: "SINGLE", markdown: "سلام" }] });
    assert.equal(draft.status, 201, JSON.stringify(draft.body));
    articleIds.push(draft.body.id as string);
    const list = await request(server).get("/api/articles");
    assert.equal(list.status, 200);
    assert.equal(list.body.some((row: { slug: string }) => row.slug === `${prefix}-draft`), false);
    const hidden = await request(server).get(`/api/articles/${prefix}-draft`);
    assert.equal(hidden.status, 404);
    const published = await auth().patch(`/api/admin/articles/${draft.body.id}`).send({ slug: `${prefix}-draft`, title: `منتشر ${stamp}`, isPublished: true, sections: [{ layout: "SINGLE", markdown: "متن منتشرشده" }] });
    assert.equal(published.status, 200, JSON.stringify(published.body));
    const shop = await request(server).get(`/api/articles/${prefix}-draft`);
    assert.equal(shop.status, 200, JSON.stringify(shop.body));
    assert.equal(shop.body.title, `منتشر ${stamp}`);
    const duplicate = await auth().post("/api/admin/articles").send({ slug: `${prefix}-draft`, title: "تکراری" });
    assert.equal(duplicate.status, 400, JSON.stringify(duplicate.body));
    const invalid = await auth().post("/api/admin/articles").send({ title: "" });
    assert.equal(invalid.status, 400, JSON.stringify(invalid.body));
    const missing = await auth().get("/api/admin/articles/00000000-0000-4000-8000-000000000011");
    assert.equal(missing.status, 404, JSON.stringify(missing.body));
    const publicMissing = await request(server).get(`/api/articles/${prefix}-missing`);
    assert.equal(publicMissing.status, 404);
    const about = await auth().post("/api/admin/articles").send({ slug: `${prefix}-about`, title: `درباره ${stamp}`, isPublished: true, isAbout: true, sections: [{ layout: "SINGLE", markdown: "درباره کلبه" }] });
    assert.equal(about.status, 201, JSON.stringify(about.body));
    articleIds.push(about.body.id as string);
    const aboutPage = await request(server).get("/api/articles/about");
    assert.equal(aboutPage.status, 200, JSON.stringify(aboutPage.body));
    if (!aboutAlreadyPublic) assert.equal(aboutPage.body.slug, `${prefix}-about`);
    const adminList = await auth().get("/api/admin/articles");
    assert.equal(adminList.status, 200);
    assert.ok(adminList.body.some((row: { id: string }) => row.id === draft.body.id));
    const removed = await auth().delete(`/api/admin/articles/${draft.body.id}`);
    assert.equal(removed.status, 200);
    articleIds.splice(articleIds.indexOf(draft.body.id as string), 1);
    const deleteMissing = await auth().delete("/api/admin/articles/00000000-0000-4000-8000-000000000011");
    assert.equal(deleteMissing.status, 404, JSON.stringify(deleteMissing.body));
  });

  test("tags reject duplicate names and a missing tag cannot be edited", async () => {
    const duplicate = await auth().post("/api/admin/tags").send({ slug: `${prefix}-tag-2`, name: `برچسب ${stamp}` });
    assert.equal(duplicate.status, 400, JSON.stringify(duplicate.body));
    const duplicateSlug = await auth().post("/api/admin/tags").send({ slug: `${prefix}-tag`, name: `برچسب دیگر ${stamp}` });
    assert.equal(duplicateSlug.status, 400, JSON.stringify(duplicateSlug.body));
    const created = await auth().post("/api/admin/tags").send({ slug: `${prefix}-tag-b`, name: `برچسب ب ${stamp}` });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    tagIds.push(created.body.id as string);
    const updated = await auth().patch(`/api/admin/tags/${created.body.id}`).send({ slug: `${prefix}-tag-b`, name: `برچسب ب ویرایش ${stamp}` });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    const missing = await auth().patch("/api/admin/tags/00000000-0000-4000-8000-000000000010").send({ slug: `${prefix}-no-tag`, name: "نیست" });
    assert.equal(missing.status, 404, JSON.stringify(missing.body));
    const removed = await auth().delete(`/api/admin/tags/${created.body.id}`);
    assert.equal(removed.status, 200);
    tagIds.pop();
    const deleteMissing = await auth().delete("/api/admin/tags/00000000-0000-4000-8000-000000000010");
    assert.equal(deleteMissing.status, 404, JSON.stringify(deleteMissing.body));
    const adminTags = await auth().get("/api/admin/tags");
    assert.equal(adminTags.status, 200);
    assert.ok(adminTags.body.some((row: { id: string }) => row.id === tagId));
  });

  test("promotions require one amount and one target, then change the public price", async () => {
    const both = await auth().post("/api/admin/promotions").send({ title: "هر دو", percent: 10, amountToman: 1000, shelfId });
    assert.equal(both.status, 400, JSON.stringify(both.body));
    const neither = await auth().post("/api/admin/promotions").send({ title: "هیچ", percent: 10 });
    assert.equal(neither.status, 400, JSON.stringify(neither.body));
    const badShelf = await auth().post("/api/admin/promotions").send({ title: "قفسه", percent: 10, shelfId: "00000000-0000-4000-8000-000000000009" });
    assert.equal(badShelf.status, 400, JSON.stringify(badShelf.body));
    const created = await auth().post("/api/admin/promotions").send({ title: `رگرسیون ${stamp}`, percent: 20, shelfId: otherShelfId, isActive: true });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    promotionIds.push(created.body.id as string);
    const promoted = await createProduct({ slug: `${prefix}-promo`, name: `پرومو ${stamp}`, kind: "UNIQUE", priceToman: 50_000, shelfIds: [otherShelfId], mediaIds: [mediaId] });
    const shop = await request(server).get(`/api/products/${prefix}-promo`);
    assert.equal(shop.status, 200, JSON.stringify(shop.body));
    assert.equal(shop.body.priceToman, 40_000);
    assert.equal(shop.body.compareAtToman, 50_000);
    const updated = await auth().patch(`/api/admin/promotions/${created.body.id}`).send({ title: `رگرسیون ${stamp}`, percent: 20, shelfId: otherShelfId, isActive: false });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    const quiet = await request(server).get(`/api/products/${prefix}-promo`);
    assert.equal(quiet.body.priceToman, 50_000);
    const missing = await auth().patch("/api/admin/promotions/00000000-0000-4000-8000-000000000008").send({ title: "نیست", percent: 5, shelfId });
    assert.equal(missing.status, 404, JSON.stringify(missing.body));
    const list = await auth().get("/api/admin/promotions");
    assert.equal(list.status, 200);
    assert.ok(list.body.some((row: { id: string }) => row.id === created.body.id));
    const removed = await auth().delete(`/api/admin/promotions/${created.body.id}`);
    assert.equal(removed.status, 200);
    promotionIds.pop();
    const deleteMissing = await auth().delete("/api/admin/promotions/00000000-0000-4000-8000-000000000008");
    assert.equal(deleteMissing.status, 404);
    assert.ok(promoted.id);
  });

  test("shipping methods validate days and a missing method cannot be changed", async () => {
    const bad = await auth().post("/api/admin/shipping").send({ name: "", priceToman: -1, estimatedDays: 0 });
    assert.equal(bad.status, 400, JSON.stringify(bad.body));
    const created = await auth().post("/api/admin/shipping").send({ name: `رگرسیون پیک ${stamp}`, priceToman: 20_000, estimatedDays: 2, isActive: true });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    shippingIds.push(created.body.id as string);
    const updated = await auth().patch(`/api/admin/shipping/${created.body.id}`).send({ name: `رگرسیون پیک ویرایش ${stamp}`, priceToman: 22_000, estimatedDays: 2, isActive: true });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.priceToman, 22_000);
    const missing = await auth().patch("/api/admin/shipping/00000000-0000-4000-8000-000000000007").send({ name: "نیست", priceToman: 1, estimatedDays: 1 });
    assert.equal(missing.status, 404, JSON.stringify(missing.body));
    const list = await auth().get("/api/admin/shipping");
    assert.equal(list.status, 200);
    assert.ok(list.body.some((row: { id: string }) => row.id === shippingId));
    const removed = await auth().delete(`/api/admin/shipping/${created.body.id}`);
    assert.equal(removed.status, 200);
    shippingIds.pop();
    const deleteMissing = await auth().delete("/api/admin/shipping/00000000-0000-4000-8000-000000000007");
    assert.equal(deleteMissing.status, 404);
  });

  test("site settings publish the home line and crafting days, and reject an impossible crafting window", async () => {
    const home = await auth().patch("/api/admin/settings").send({ key: "home.promoText", value: `رگرسیون ${stamp}` });
    assert.equal(home.status, 200, JSON.stringify(home.body));
    const publicHome = await request(server).get("/api/settings/home");
    assert.equal(publicHome.status, 200, JSON.stringify(publicHome.body));
    assert.equal(publicHome.body.promoText, `رگرسیون ${stamp}`);
    const days = await auth().patch("/api/admin/settings").send({ key: "crafting.days", value: "45" });
    assert.equal(days.status, 200, JSON.stringify(days.body));
    const publicDays = await request(server).get("/api/settings/crafting");
    assert.equal(publicDays.status, 200, JSON.stringify(publicDays.body));
    assert.equal(publicDays.body.days, 45);
    const zero = await auth().patch("/api/admin/settings").send({ key: "crafting.days", value: "0" });
    assert.equal(zero.status, 400, JSON.stringify(zero.body));
    const huge = await auth().patch("/api/admin/settings").send({ key: "crafting.days", value: "999" });
    assert.equal(huge.status, 400, JSON.stringify(huge.body));
    const blank = await auth().patch("/api/admin/settings").send({ key: "", value: "x" });
    assert.equal(blank.status, 400, JSON.stringify(blank.body));
    const list = await auth().get("/api/admin/settings");
    assert.equal(list.status, 200);
    assert.ok(list.body.some((row: { key: string; value: string }) => row.key === "home.promoText" && row.value === `رگرسیون ${stamp}`));
  });

  test("media upload stores a webp, serves it, and rejects a missing or non-image file", async () => {
    const anon = await request(server).post("/api/admin/uploads").attach("file", png, { filename: "pixel.png", contentType: "image/png" });
    assert.equal(anon.status, 401, JSON.stringify(anon.body));
    const missing = await auth().post("/api/admin/uploads");
    assert.equal(missing.status, 400, JSON.stringify(missing.body));
    const text = await auth().post("/api/admin/uploads").attach("file", Buffer.from("hello"), { filename: "note.txt", contentType: "text/plain" });
    // Multer's fileFilter throws a generic Error, so Nest answers 500. This predates the OAuth guard swap.
    assert.equal(text.status, 500, JSON.stringify(text.body));
    const listed = await auth().get("/api/admin/media").query({ kind: "IMAGE" });
    assert.equal(listed.status, 200);
    assert.ok(listed.body.some((row: { id: string }) => row.id === mediaId));
    const all = await auth().get("/api/admin/media").query({ kind: "NOPE" });
    assert.equal(all.status, 200);
    assert.ok(all.body.some((row: { id: string }) => row.id === mediaId));
    const file = await request(server).get(mediaUrl);
    assert.equal(file.status, 200, `${mediaUrl} :: ${file.text?.slice?.(0, 300)}`);
    assert.match(String(file.headers["content-type"]), /image\/webp/);
    const renamed = await auth().patch(`/api/admin/media/${mediaId}`).send({ alt: `رگرسیون ${stamp}` });
    assert.equal(renamed.status, 200, JSON.stringify(renamed.body));
    assert.equal(renamed.body.alt, `رگرسیون ${stamp}`);
    const missingMedia = await auth().patch("/api/admin/media/00000000-0000-4000-8000-000000000006").send({ alt: "نیست" });
    assert.equal(missingMedia.status, 404, JSON.stringify(missingMedia.body));
    const extra = await auth().post("/api/admin/uploads").attach("file", png, { filename: "pixel.png", contentType: "image/png" });
    assert.equal(extra.status, 201, JSON.stringify(extra.body));
    mediaIds.push(extra.body.id as string);
    const removed = await auth().delete(`/api/admin/media/${extra.body.id}`);
    assert.equal(removed.status, 200, JSON.stringify(removed.body));
    assert.equal(removed.body.ok, true);
    mediaIds.pop();
    const gone = await request(server).get(extra.body.url as string);
    assert.equal(gone.status, 404);
    const deleteMissing = await auth().delete("/api/admin/media/00000000-0000-4000-8000-000000000006");
    assert.equal(deleteMissing.status, 404, JSON.stringify(deleteMissing.body));
  });

  test("checkout rejects an empty cart, a bad phone, and an unusable shipping method", async () => {
    const empty = await request(server).post("/api/orders").send({});
    assert.equal(empty.status, 400, JSON.stringify(empty.body));
    const phone = await request(server).post("/api/orders").send(orderBody("12345", [{ kind: "UNIQUE", productId: uniqueProductId }]));
    assert.equal(phone.status, 400, JSON.stringify(phone.body));
    const ship = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "UNIQUE", productId: uniqueProductId }], { shippingMethodId: "00000000-0000-4000-8000-000000000005" }));
    assert.equal(ship.status, 400, JSON.stringify(ship.body));
    const inactive = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "UNIQUE", productId: uniqueProductId }], { shippingMethodId: inactiveShippingId }));
    assert.equal(inactive.status, 400, JSON.stringify(inactive.body));
    const hidden = await createProduct({ slug: `${prefix}-unsold`, name: `ناموجود ${stamp}`, kind: "UNIQUE", isActive: false });
    const closed = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "UNIQUE", productId: hidden.id }]));
    assert.equal(closed.status, 400, JSON.stringify(closed.body));
  });

  test("a unique order reserves the piece, pays through the sandbox gateway, and can be tracked", async () => {
    const product = await createProduct({ slug: `${prefix}-pay`, name: `قابل پرداخت ${stamp}`, kind: "UNIQUE", priceToman: 100_000, mediaIds: [mediaId] });
    const phone = nextPhone();
    const beforeCalls = zibalCalls;
    const placed = await request(server).post("/api/orders").send(orderBody(phone, [{ kind: "UNIQUE", productId: product.id }]));
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    assert.equal(placed.body.status, "AWAITING_PAYMENT");
    assert.equal(placed.body.subtotalToman, 100_000);
    assert.equal(placed.body.shippingToman, 45_000);
    assert.equal(placed.body.totalToman, 145_000);
    assert.equal(placed.body.canPay, true);
    assert.match(String(placed.body.paymentUrl), /gateway\.zibal\.ir\/start\//);
    assert.ok(zibalCalls > beforeCalls);
    orderIds.push(placed.body.id as string);
    const trackId = String(placed.body.paymentTrackId);
    const shop = await request(server).get(`/api/orders/${placed.body.code}`);
    assert.equal(shop.status, 200, JSON.stringify(shop.body));
    assert.equal(shop.body.code, placed.body.code);
    const found = await request(server).get("/api/orders/lookup").query({ code: placed.body.code, phone });
    assert.equal(found.status, 200, JSON.stringify(found.body));
    const wrongPhone = await request(server).get("/api/orders/lookup").query({ code: placed.body.code, phone: "09120000000" });
    assert.equal(wrongPhone.status, 404, JSON.stringify(wrongPhone.body));
    const badLookup = await request(server).get("/api/orders/lookup").query({ code: "x" });
    assert.equal(badLookup.status, 400, JSON.stringify(badLookup.body));
    const missingOrder = await request(server).get(`/api/orders/${prefix}-missing`);
    assert.equal(missingOrder.status, 404);
    const reserved = await auth().get(`/api/admin/products/${product.id}`);
    assert.equal(reserved.body.uniqueAvailable, false);
    const again = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "UNIQUE", productId: product.id }]));
    assert.equal(again.status, 400, JSON.stringify(again.body));
    const cancelledPay = await request(server).post(`/api/orders/${placed.body.code}/verify-payment`).send({ trackId, success: false });
    assert.equal(cancelledPay.status, 201, JSON.stringify(cancelledPay.body));
    assert.equal(cancelledPay.body.status, "AWAITING_PAYMENT");
    const mismatch = await request(server).post(`/api/orders/${placed.body.code}/verify-payment`).send({ trackId: "1", success: true });
    assert.equal(mismatch.status, 502, JSON.stringify(mismatch.body));
    const missingTrack = await request(server).post(`/api/orders/${placed.body.code}/verify-payment`).send({});
    assert.equal(missingTrack.status, 400, JSON.stringify(missingTrack.body));
    const paid = await request(server).post(`/api/orders/${placed.body.code}/verify-payment`).send({ trackId, success: "1" });
    assert.equal(paid.status, 201, JSON.stringify(paid.body));
    assert.equal(paid.body.status, "PENDING_REVIEW");
    assert.ok(paid.body.paidAt);
    assert.equal(paid.body.paymentRefNumber, `ref-${trackId}`);
    const repay = await request(server).post(`/api/orders/${placed.body.code}/pay`);
    assert.equal(repay.status, 502, JSON.stringify(repay.body));
    const payMissing = await request(server).post(`/api/orders/${prefix}-missing/pay`);
    assert.equal(payMissing.status, 404);
    const audits = await auth().get("/api/admin/payment-audits").query({ q: placed.body.code });
    assert.equal(audits.status, 200, JSON.stringify(audits.body));
    assert.ok(audits.body.total >= 1);
    assert.equal(audits.body.items[0].orderCode, placed.body.code);
    const badAudit = await auth().get("/api/admin/payment-audits").query({ status: "NOPE" });
    assert.equal(badAudit.status, 400, JSON.stringify(badAudit.body));
    const adminOrders = await auth().get("/api/admin/orders").query({ status: "PENDING_REVIEW" });
    assert.equal(adminOrders.status, 200);
    const listed = adminOrders.body.find((row: { id: string }) => row.id === placed.body.id);
    assert.ok(listed);
    assert.equal(listed.paymentProvider, "zibal");
  });

  test("cancelling an order puts the unique piece back, and a crafted line does not reserve it", async () => {
    const product = await createProduct({ slug: `${prefix}-cancel`, name: `قابل لغو ${stamp}`, kind: "UNIQUE", priceToman: 30_000 });
    const placed = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "UNIQUE", productId: product.id }]));
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    orderIds.push(placed.body.id as string);
    const held = await auth().get(`/api/admin/products/${product.id}`);
    assert.equal(held.body.uniqueAvailable, false);
    const cancelled = await auth().patch(`/api/admin/orders/${placed.body.id}/status`).send({ status: "CANCELLED" });
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
    assert.equal(cancelled.body.status, "CANCELLED");
    const released = await auth().get(`/api/admin/products/${product.id}`);
    assert.equal(released.body.uniqueAvailable, true);
    const badStatus = await auth().patch(`/api/admin/orders/${placed.body.id}/status`).send({ status: "NOPE" });
    assert.equal(badStatus.status, 400, JSON.stringify(badStatus.body));
    const missing = await auth().patch("/api/admin/orders/00000000-0000-4000-8000-000000000004/status").send({ status: "CONFIRMED" });
    assert.equal(missing.status, 404, JSON.stringify(missing.body));

    const craftedProduct = await createProduct({ slug: `${prefix}-craft`, name: `ساخت ${stamp}`, kind: "UNIQUE", priceToman: 40_000 });
    const days = await request(server).get("/api/settings/crafting");
    const crafted = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "UNIQUE", productId: craftedProduct.id, crafting: true }]));
    assert.equal(crafted.status, 201, JSON.stringify(crafted.body));
    orderIds.push(crafted.body.id as string);
    assert.equal(crafted.body.isCrafting, true);
    assert.equal(crafted.body.craftingDays, days.body.days);
    const stillThere = await auth().get(`/api/admin/products/${craftedProduct.id}`);
    assert.equal(stillThere.body.uniqueAvailable, true);
    const emptyItems = await auth().patch(`/api/admin/orders/${crafted.body.id}/items`).send({ items: [] });
    assert.equal(emptyItems.status, 400, JSON.stringify(emptyItems.body));
  });

  test("admin cancel of a paid Torob Pay order marks the audit cancelled and does not call Torob again", async () => {
    const product = await createProduct({ slug: `${prefix}-torob-ok`, name: `ترب موفق ${stamp}`, kind: "UNIQUE", priceToman: 50_000 });
    const phone = nextPhone();
    const placed = await request(server).post("/api/orders").send(orderBody(phone, [{ kind: "UNIQUE", productId: product.id }]));
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    orderIds.push(placed.body.id as string);
    const trackId = `torob-ok-${stamp}`;
    await markPaid(placed.body.id as string, { refNumber: `ref-${trackId}` });
    await prisma.paymentAudit.create({
      data: {
        orderId: placed.body.id as string,
        orderCode: placed.body.code as string,
        phone,
        amountToman: placed.body.totalToman as number,
        status: "PAID",
        provider: "torobpay",
        trackId,
      },
    });

    torobCancelMode = "ok";
    const before = torobCancelCalls;
    const cancelled = await auth().patch(`/api/admin/orders/${placed.body.id}/status`).send({ status: "CANCELLED" });
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
    assert.equal(cancelled.body.status, "CANCELLED");
    assert.equal(cancelled.body.torobPayWarning, undefined);
    assert.equal(torobCancelCalls, before + 1);
    assert.equal(torobCancelTokens.at(-1), trackId);
    const audit = await prisma.paymentAudit.findFirst({
      where: { orderId: placed.body.id as string, provider: "torobpay" },
    });
    assert.equal(audit?.status, "CANCELLED");
    assert.match(audit?.error ?? "", /لغو سفارش/);
    const released = await auth().get(`/api/admin/products/${product.id}`);
    assert.equal(released.body.uniqueAvailable, true);

    const again = await auth().patch(`/api/admin/orders/${placed.body.id}/status`).send({ status: "CANCELLED" });
    assert.equal(again.status, 200, JSON.stringify(again.body));
    assert.equal(again.body.status, "CANCELLED");
    assert.equal(again.body.torobPayWarning, undefined);
    assert.equal(torobCancelCalls, before + 1);
    const stillCancelled = await prisma.paymentAudit.findFirst({
      where: { orderId: placed.body.id as string, provider: "torobpay" },
    });
    assert.equal(stillCancelled?.status, "CANCELLED");
  });

  test("admin cancel warns when Torob Pay refuses and leaves the paid audit in place", async () => {
    const product = await createProduct({ slug: `${prefix}-torob-fail`, name: `ترب ناموفق ${stamp}`, kind: "UNIQUE", priceToman: 60_000 });
    const phone = nextPhone();
    const placed = await request(server).post("/api/orders").send(orderBody(phone, [{ kind: "UNIQUE", productId: product.id }]));
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    orderIds.push(placed.body.id as string);
    const trackId = `torob-fail-${stamp}`;
    await markPaid(placed.body.id as string, { refNumber: `ref-${trackId}` });
    await prisma.paymentAudit.create({
      data: {
        orderId: placed.body.id as string,
        orderCode: placed.body.code as string,
        phone,
        amountToman: placed.body.totalToman as number,
        status: "PAID",
        provider: "torobpay",
        trackId,
      },
    });

    torobCancelMode = "fail";
    const before = torobCancelCalls;
    const cancelled = await auth().patch(`/api/admin/orders/${placed.body.id}/status`).send({ status: "CANCELLED" });
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
    assert.equal(cancelled.body.status, "CANCELLED");
    assert.match(String(cancelled.body.torobPayWarning), /لغو پرداخت ترب‌پی انجام نشد/);
    assert.match(String(cancelled.body.torobPayWarning), /مهلت لغو ترب‌پی گذشته است/);
    assert.equal(torobCancelCalls, before + 1);
    assert.equal(torobCancelTokens.at(-1), trackId);
    const audit = await prisma.paymentAudit.findFirst({
      where: { orderId: placed.body.id as string, provider: "torobpay" },
    });
    assert.equal(audit?.status, "PAID");
    assert.match(audit?.error ?? "", /مهلت لغو ترب‌پی گذشته است/);

    const again = await auth().patch(`/api/admin/orders/${placed.body.id}/status`).send({ status: "CANCELLED" });
    assert.equal(again.status, 200, JSON.stringify(again.body));
    assert.equal(torobCancelCalls, before + 1);
    const unchanged = await prisma.paymentAudit.findFirst({
      where: { orderId: placed.body.id as string, provider: "torobpay" },
    });
    assert.equal(unchanged?.status, "PAID");

    const restored = await auth().patch(`/api/admin/orders/${placed.body.id}/status`).send({ status: "PENDING_REVIEW" });
    assert.equal(restored.status, 200, JSON.stringify(restored.body));
    assert.equal(restored.body.status, "PENDING_REVIEW");
    torobCancelMode = "ok";
    const retried = await auth().patch(`/api/admin/orders/${placed.body.id}/status`).send({ status: "CANCELLED" });
    assert.equal(retried.status, 200, JSON.stringify(retried.body));
    assert.equal(retried.body.torobPayWarning, undefined);
    assert.equal(torobCancelCalls, before + 2);
    const settled = await prisma.paymentAudit.findFirst({
      where: { orderId: placed.body.id as string, provider: "torobpay" },
    });
    assert.equal(settled?.status, "CANCELLED");
    torobCancelMode = "ok";
  });

  test("cancelling a Zibal-paid order does not call Torob Pay or change that audit", async () => {
    const product = await createProduct({ slug: `${prefix}-zibal-cancel`, name: `زیبال لغو ${stamp}`, kind: "UNIQUE", priceToman: 70_000 });
    const placed = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "UNIQUE", productId: product.id }]));
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    orderIds.push(placed.body.id as string);
    const trackId = String(placed.body.paymentTrackId);
    const paid = await request(server).post(`/api/orders/${placed.body.code}/verify-payment`).send({ trackId, success: "1" });
    assert.equal(paid.status, 201, JSON.stringify(paid.body));
    assert.ok(paid.body.paidAt);

    torobCancelMode = "fail";
    const before = torobCancelCalls;
    const cancelled = await auth().patch(`/api/admin/orders/${placed.body.id}/status`).send({ status: "CANCELLED" });
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
    assert.equal(cancelled.body.status, "CANCELLED");
    assert.equal(cancelled.body.torobPayWarning, undefined);
    assert.equal(torobCancelCalls, before);
    const audit = await prisma.paymentAudit.findFirst({
      where: { orderId: placed.body.id as string, provider: "zibal", status: "PAID" },
    });
    assert.ok(audit);
    assert.equal(audit?.status, "PAID");
    torobCancelMode = "ok";
  });

  test("standard stock blocks an oversized line and an admin can edit the address", async () => {
    const product = await createProduct({ slug: `${prefix}-stock`, name: `موجودی کم ${stamp}`, kind: "STANDARD", stock: 2, priceToman: 15_000 });
    const skuId = product.skus[0].id as string;
    const tooMany = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "STANDARD", productId: product.id, skuId, quantity: 3 }]));
    assert.equal(tooMany.status, 400, JSON.stringify(tooMany.body));
    const phone = nextPhone();
    const placed = await request(server).post("/api/orders").send(orderBody(phone, [{ kind: "STANDARD", productId: product.id, skuId, quantity: 2 }]));
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    orderIds.push(placed.body.id as string);
    assert.equal(placed.body.items[0].quantity, 2);
    const afterStock = await auth().get(`/api/admin/products/${product.id}`);
    assert.equal(afterStock.body.skus[0].stock, 0);
    const soldOut = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "STANDARD", productId: product.id, skuId, quantity: 1 }]));
    assert.equal(soldOut.status, 400, JSON.stringify(soldOut.body));
    const edited = await auth().patch(`/api/admin/orders/${placed.body.id}`).send({
      ...orderBody(phone, [{ kind: "STANDARD", productId: product.id, skuId, quantity: 2 }]),
      addressLine: "خیابان ویرایش شده پلاک ۲",
      notes: "یادداشت مدیر",
    });
    assert.equal(edited.status, 200, JSON.stringify(edited.body));
    assert.equal(edited.body.addressLine, "خیابان ویرایش شده پلاک ۲");
    assert.equal(edited.body.notes, "یادداشت مدیر");
    const badOrder = await auth().patch("/api/admin/orders/00000000-0000-4000-8000-000000000003").send(orderBody(phone, [{ kind: "STANDARD", productId: product.id, skuId, quantity: 2 }]));
    assert.equal(badOrder.status, 404, JSON.stringify(badOrder.body));
  });

  test("a collection checkout buys every member and a logged-in customer phone wins", async () => {
    const product = await createProduct({ slug: `${prefix}-member`, name: `عضو مجموعه ${stamp}`, kind: "STANDARD", stock: 4, priceToman: 25_000, shelfIds: [shelfId] });
    const collection = await auth().post("/api/admin/collections").send({ slug: `${prefix}-cart`, name: `سبد مجموعه ${stamp}`, shelfId, productIds: [product.id], discountPercent: 20, isActive: true });
    assert.equal(collection.status, 201, JSON.stringify(collection.body));
    collectionIds.push(collection.body.id as string);
    const placed = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "COLLECTION", collectionId: collection.body.id }]));
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    orderIds.push(placed.body.id as string);
    assert.equal(placed.body.subtotalToman, 20_000);
    const stock = await auth().get(`/api/admin/products/${product.id}`);
    assert.equal(stock.body.skus[0].stock, 3);
    const asleep = await auth().post("/api/admin/collections").send({ slug: `${prefix}-asleep-cart`, name: "خاموش سبد", shelfId, productIds: [standardProductId], isActive: false });
    assert.equal(asleep.status, 201, JSON.stringify(asleep.body));
    collectionIds.push(asleep.body.id as string);
    const refused = await request(server).post("/api/orders").send(orderBody(nextPhone(), [{ kind: "COLLECTION", collectionId: asleep.body.id }]));
    assert.equal(refused.status, 400, JSON.stringify(refused.body));

    const customerPhone = nextPhone();
    const otherPhone = nextPhone();
    const code = "24680";
    const customer = await prisma.customer.create({ data: { phone: customerPhone } });
    await prisma.customerOtp.create({
      data: { customerId: customer.id, codeHash: await argon2.hash(code), expiresAt: new Date(Date.now() + 60_000) },
    });
    const session = await request(server).post("/api/auth/otp/verify").send({ phone: customerPhone, code });
    assert.equal(session.status, 201, JSON.stringify(session.body));
    const authedOrder = await request(server)
      .post("/api/orders")
      .set("Authorization", `Bearer ${session.body.token}`)
      .send(orderBody(otherPhone, [{ kind: "STANDARD", productId: standardProductId, skuId: standardSkuId, quantity: 1 }]));
    assert.equal(authedOrder.status, 201, JSON.stringify(authedOrder.body));
    orderIds.push(authedOrder.body.id as string);
    assert.equal(authedOrder.body.phone, customerPhone);
  });

  test("customer otp verifies a real code and rejects a bad, expired, or repeated one", async () => {
    const badPhone = await request(server).post("/api/auth/otp/request").send({ phone: "123" });
    assert.equal(badPhone.status, 400, JSON.stringify(badPhone.body));
    const unknown = await request(server).post("/api/auth/otp/verify").send({ phone: "09123330000", code: "00000" });
    assert.equal(unknown.status, 401, JSON.stringify(unknown.body));
    const phone = nextPhone();
    const customer = await prisma.customer.create({ data: { phone } });
    await prisma.customerOtp.create({
      data: { customerId: customer.id, codeHash: await argon2.hash("11111"), expiresAt: new Date(Date.now() - 1000) },
    });
    const expired = await request(server).post("/api/auth/otp/verify").send({ phone, code: "11111" });
    assert.equal(expired.status, 401, JSON.stringify(expired.body));
    await prisma.customerOtp.create({
      data: { customerId: customer.id, codeHash: await argon2.hash("22222"), expiresAt: new Date(Date.now() + 120_000) },
    });
    const wrong = await request(server).post("/api/auth/otp/verify").send({ phone, code: "00000" });
    assert.equal(wrong.status, 401, JSON.stringify(wrong.body));
    const ok = await request(server).post("/api/auth/otp/verify").send({ phone, code: "۲۲۲۲۲" });
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
    assert.equal(ok.body.profile.phone, phone);
    assert.equal(typeof ok.body.token, "string");
    const replay = await request(server).post("/api/auth/otp/verify").send({ phone, code: "22222" });
    assert.equal(replay.status, 401, JSON.stringify(replay.body));
    const me = await request(server).get("/api/auth/me").set("Authorization", `Bearer ${ok.body.token}`);
    assert.equal(me.status, 200, JSON.stringify(me.body));
    assert.equal(me.body.phone, phone);
    const anon = await request(server).get("/api/auth/me");
    assert.equal(anon.status, 401, JSON.stringify(anon.body));
    const adminOnMe = await request(server).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    assert.equal(adminOnMe.status, 401, JSON.stringify(adminOnMe.body));
    const shortCode = await request(server).post("/api/auth/otp/verify").send({ phone, code: "12" });
    assert.equal(shortCode.status, 400, JSON.stringify(shortCode.body));
    await prisma.customerOtp.create({
      data: { customerId: customer.id, codeHash: await argon2.hash("33333"), expiresAt: new Date(Date.now() + 120_000) },
    });
    const limited = await request(server).post("/api/auth/otp/request").send({ phone });
    assert.equal(limited.status, 429, JSON.stringify(limited.body));
  });

  test("notification channels update phones and reject an unknown kind or too many numbers", async () => {
    const list = await auth().get("/api/admin/notifications");
    assert.equal(list.status, 200, JSON.stringify(list.body));
    assert.ok(list.body.some((row: { kind: string }) => row.kind === "ORDER_DIGEST"));
    const anon = await request(server).get("/api/admin/notifications");
    assert.equal(anon.status, 401);
    const updated = await auth().patch("/api/admin/notifications/ORDER_DIGEST").send({ intervalHours: 6, isActive: false, phones: ["09120000111", "09120000111"] });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.intervalHours, 6);
    assert.equal(updated.body.isActive, false);
    assert.equal(updated.body.phones.length, 1);
    const tooMany = await auth().patch("/api/admin/notifications/ORDER_DIGEST").send({ intervalHours: 6, isActive: false, phones: ["09120000111", "09120000112", "09120000113", "09120000114", "09120000115"] });
    assert.equal(tooMany.status, 400, JSON.stringify(tooMany.body));
    const badHours = await auth().patch("/api/admin/notifications/ORDER_DIGEST").send({ intervalHours: 0, isActive: true, phones: [] });
    assert.equal(badHours.status, 400, JSON.stringify(badHours.body));
    const badKind = await auth().patch("/api/admin/notifications/NOT_A_KIND").send({ intervalHours: 6, isActive: false, phones: [] });
    assert.equal(badKind.status, 400, JSON.stringify(badKind.body));
  });

  test("sms audits can be filtered and an unknown status is rejected", async () => {
    const key = `${prefix}-sms`;
    await prisma.smsAudit.create({
      data: { idempotencyKey: key, receptor: "09124445566", message: "رگرسیون", status: "FAILED", error: "not configured" },
    });
    const found = await auth().get("/api/admin/sms-audits").query({ q: key, status: "FAILED" });
    assert.equal(found.status, 200, JSON.stringify(found.body));
    assert.equal(found.body.total, 1);
    assert.equal(found.body.items[0].idempotencyKey, key);
    assert.equal(found.body.page, 1);
    const empty = await auth().get("/api/admin/sms-audits").query({ q: `${prefix}-absent` });
    assert.equal(empty.status, 200);
    assert.equal(empty.body.total, 0);
    assert.equal(empty.body.pageCount, 1);
    const bad = await auth().get("/api/admin/sms-audits").query({ status: "NOPE" });
    assert.equal(bad.status, 400, JSON.stringify(bad.body));
    const anon = await request(server).get("/api/admin/sms-audits");
    assert.equal(anon.status, 401);
  });

  test("torob feed requires its token and returns the active image catalog", async () => {
    const missing = await request(server).post("/torob_api/v3/products").send({ page: 1, sort: "date_added_desc" });
    assert.equal(missing.status, 401, JSON.stringify(missing.body));
    const badVersion = await request(server).post("/torob_api/v3/products").set(await torobHeaders()).set("X-Torob-Token-Version", "2").send({ page: 1, sort: "date_added_desc" });
    assert.equal(badVersion.status, 401, JSON.stringify(badVersion.body));
    const badToken = await request(server).post("/torob_api/v3/products").set("X-Torob-Token", "nope").set("X-Torob-Token-Version", "1").send({ page: 1, sort: "date_added_desc" });
    assert.equal(badToken.status, 401, JSON.stringify(badToken.body));
    const empty = await request(server).post("/torob_api/v3/products").set(await torobHeaders()).send({});
    assert.equal(empty.status, 400, JSON.stringify(empty.body));
    const badSort = await request(server).post("/torob_api/v3/products").set(await torobHeaders()).send({ page: 1, sort: "nope" });
    assert.equal(badSort.status, 400, JSON.stringify(badSort.body));
    const mixed = await request(server).post("/torob_api/v3/products").set(await torobHeaders()).send({ page_urls: ["https://shop.example/product/a"], sort: "date_added_desc" });
    assert.equal(mixed.status, 400, JSON.stringify(mixed.body));
    const page = await request(server).post("/torob_api/v3/products").set(await torobHeaders()).send({ page: 1, sort: "date_added_desc" });
    assert.equal(page.status, 200, JSON.stringify(page.body));
    assert.equal(page.body.api_version, "torob_api_v3");
    assert.equal(page.headers["x-robots-tag"], "noindex, nofollow");
    assert.ok(page.body.products.some((row: { page_unique: string }) => row.page_unique === uniqueProductId));
    const byUrl = await request(server).post("/torob_api/v3/products").set(await torobHeaders()).send({ page_urls: [`https://shop.example/product/${prefix}-unique`] });
    assert.equal(byUrl.status, 200, JSON.stringify(byUrl.body));
    assert.ok(byUrl.body.products.some((row: { page_unique: string }) => row.page_unique === uniqueProductId));
    const byId = await request(server).post("/torob_api/v3/products").set(await torobHeaders()).send({ page_uniques: [uniqueProductId, "00000000-0000-4000-8000-000000000002"] });
    assert.equal(byId.status, 200, JSON.stringify(byId.body));
    assert.equal(byId.body.products.length, 1);
    const cursor = await request(server).post("/torob_api/v3/products").set(await torobHeaders()).send({ sort: "product_id_desc" });
    assert.equal(cursor.status, 200, JSON.stringify(cursor.body));
    assert.ok(Array.isArray(cursor.body.products));
  });

  test("unknown api routes 404 and the shop settings route stays mounted", async () => {
    const missing = await request(server).get("/api/does-not-exist");
    assert.equal(missing.status, 404);
    const home = await request(server).get("/api/settings/home");
    assert.equal(home.status, 200);
    assert.equal(typeof home.body.promoText, "string");
    const crafting = await request(server).get("/api/settings/crafting");
    assert.equal(crafting.status, 200);
    assert.equal(typeof crafting.body.days, "number");
  });

  function auth() {
    return {
      get: (url: string) => request(server).get(url).set("Authorization", `Bearer ${token}`),
      post: (url: string) => request(server).post(url).set("Authorization", `Bearer ${token}`),
      patch: (url: string) => request(server).patch(url).set("Authorization", `Bearer ${token}`),
      delete: (url: string) => request(server).delete(url).set("Authorization", `Bearer ${token}`),
    };
  }

  function productBody(overrides: Record<string, unknown> = {}) {
    return {
      slug: `${prefix}-item`,
      name: `کالا ${stamp}`,
      subtitle: "آزمایش",
      description: "شرح کالای رگرسیون برای آزمون سطح فروشگاه",
      origin: `رگرسیون ${stamp}`,
      property: "آزمایشی",
      weightGram: 120,
      priceToman: 100_000,
      kind: "UNIQUE",
      uniqueAvailable: true,
      isFeatured: false,
      isActive: true,
      shelfIds: [] as string[],
      ...overrides,
    };
  }

  async function createProduct(overrides: Record<string, unknown>) {
    const res = await auth().post("/api/admin/products").send(productBody(overrides));
    assert.equal(res.status, 201, JSON.stringify(res.body));
    productIds.push(res.body.id as string);
    return res.body as { id: string; skus: Array<{ id: string; stock: number }>; pieces: Array<{ id: string; name: string }> };
  }

  async function createShelf(slug: string, name: string) {
    const res = await auth().post("/api/admin/categories").send({ slug, name, sortOrder: 1 });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    shelfIds.push(res.body.id as string);
    return res.body as { id: string };
  }

  function nextPhone() {
    phoneSerial += 1;
    const phone = `0912${String(phoneSerial).padStart(7, "0")}`;
    phones.push(phone);
    return phone;
  }

  function markPaid(id: string, data: { refNumber: string }) {
    return prisma.order.update({
      where: { id },
      data: { status: "PENDING_REVIEW", paidAt: new Date(), paymentRefNumber: data.refNumber },
    });
  }

  function orderBody(phone: string, items: unknown[], overrides: Record<string, unknown> = {}) {
    return {
      fullName: "خریدار رگرسیون",
      phone,
      province: "تهران",
      city: "تهران",
      addressLine: "خیابان آزمون کوچه کلبه پلاک ۱",
      postalCode: "1234567890",
      shippingMethodId: shippingId,
      items,
      ...overrides,
    };
  }

  async function signJwt(payload: Record<string, unknown>, expiresIn = "1h") {
    const now = Math.floor(Date.now() / 1000);
    const exp = expiresIn.startsWith("-") ? now - 30 : now + 3600;
    return new SignJWT(payload)
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(exp - 60)
      .setExpirationTime(exp)
      .sign(new TextEncoder().encode(process.env.JWT_SECRET));
  }

  async function torobHeaders() {
    const jwt = await new SignJWT({ aud: "regression-torob" })
      .setProtectedHeader({ alg: "EdDSA" })
      .setAudience("regression-torob")
      .setExpirationTime("5m")
      .sign(torobKey);
    return { "X-Torob-Token": jwt, "X-Torob-Token-Version": "1" };
  }

  async function restoreSetting(key: string, saved: { value: string } | null) {
    if (saved) {
      await prisma.siteSetting.upsert({ where: { key }, create: { key, value: saved.value }, update: { value: saved.value } });
      return;
    }
    await prisma.siteSetting.deleteMany({ where: { key } });
  }
});
